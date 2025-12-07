import express from 'express';
import Bus from '../models/Bus.js';
import Tracking from '../models/Tracking.js';
import routeService from '../services/routeService.js';
import isAuthenticated from '../middleware/isAuthenticated.js';
const router = express.Router();

// Get all buses
router.get('/', async (req, res) => {
  try {
    const { active, page = 1, limit = 10 } = req.query;
    const query = active !== undefined ? { isActive: active === 'true' } : {};

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const buses = await Bus.find(query)
      .populate('driverId', 'name email phone')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .lean();

    const total = await Bus.countDocuments(query);

    res.json({
      success: true,
      data: buses,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit))
      }
    });

  } catch (error) {
    console.error('Error fetching buses:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching buses',
      error: error.message
    });
  }
});

// Get single bus by ID
router.get('/:id', async (req, res) => {
  try {
    const bus = await Bus.findById(req.params.id)
      .populate('driverId', 'name email phone');

    if (!bus) {
      return res.status(404).json({
        success: false,
        message: 'Bus not found'
      });
    }

    res.json({
      success: true,
      data: bus
    });

  } catch (error) {
    console.error('Error fetching bus:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching bus',
      error: error.message
    });
  }
});

// Get bus by bus number
router.get('/number/:busNumber', async (req, res) => {
  try {
    const bus = await Bus.findOne({
      busNumber: req.params.busNumber.toUpperCase()
    }).populate('driverId', 'name email phone');

    if (!bus) {
      return res.status(404).json({
        success: false,
        message: 'Bus not found'
      });
    }

    res.json({
      success: true,
      data: bus
    });

  } catch (error) {
    console.error('Error fetching bus by number:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching bus',
      error: error.message
    });
  }
});

// Create new bus (temporary non-authenticated for testing)
router.post('/create-test', async (req, res) => {
  try {
    const {
      busNumber,
      routeNumber,
      driverId,
      driverName,
      driverLicenseNumber,
      route,
      capacity
    } = req.body;

    // Validate required fields
    if (!busNumber || !routeNumber || !driverId || !driverName || !route) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: busNumber, routeNumber, driverId, driverName, route'
      });
    }

    // Check if bus number already exists
    const existingBus = await Bus.findOne({
      busNumber: busNumber.toUpperCase()
    });

    if (existingBus) {
      return res.status(409).json({
        success: false,
        message: 'Bus number already exists'
      });
    }

    // Check if route number already exists
    const existingRoute = await Bus.findOne({
      routeNumber: routeNumber.toUpperCase()
    });

    if (existingRoute) {
      return res.status(409).json({
        success: false,
        message: 'Route number already exists'
      });
    }

    const bus = new Bus({
      busNumber: busNumber.toUpperCase(),
      routeNumber: routeNumber.toUpperCase(),
      driverId,
      driverName,
      driverLicenseNumber,
      route,
      capacity: capacity || 50
    });

    await bus.save();

    res.status(201).json({
      success: true,
      message: 'Bus created successfully',
      data: bus
    });

  } catch (error) {
    console.error('Error creating bus:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating bus',
      error: error.message
    });
  }
});

// Assign or create bus for driver (handles duplicates)
router.post('/assign-driver', async (req, res) => {
  try {
    const {
      driverId,
      driverName,
      driverLicenseNumber,
      route,
      capacity
    } = req.body;

    // Validate required fields
    if (!driverId || !driverName || !route) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: driverId, driverName, route'
      });
    }

    // Check if driver already has an assigned bus
    const existingBus = await Bus.findOne({
      driverId: driverId,
      isActive: false // Only get inactive buses (not currently on shift)
    });

    if (existingBus) {
      // Driver already has a bus, return it
      console.log(`Driver ${driverName} already has bus ${existingBus.busNumber}`);

      return res.status(200).json({
        success: true,
        message: 'Driver already has an assigned bus',
        data: existingBus,
        isExisting: true
      });
    }

    // Generate unique bus and route numbers
    let busNumber, routeNumber;
    let isUnique = false;
    let attempts = 0;
    const maxAttempts = 10;

    while (!isUnique && attempts < maxAttempts) {
      busNumber = `BUS${Math.floor(Math.random() * 9000) + 1000}`;
      routeNumber = `R${Math.floor(Math.random() * 900) + 100}`;

      // Check if both numbers are unique
      const busExists = await Bus.findOne({ busNumber: busNumber.toUpperCase() });
      const routeExists = await Bus.findOne({ routeNumber: routeNumber.toUpperCase() });

      if (!busExists && !routeExists) {
        isUnique = true;
      }
      attempts++;
    }

    if (!isUnique) {
      return res.status(500).json({
        success: false,
        message: 'Unable to generate unique bus/route numbers after multiple attempts'
      });
    }

    // Create new bus for driver
    const bus = new Bus({
      busNumber: busNumber.toUpperCase(),
      routeNumber: routeNumber.toUpperCase(),
      driverId,
      driverName,
      driverLicenseNumber,
      route,
      capacity: capacity || 50,
      isActive: false,
      status: 'stopped'
    });

    await bus.save();

    console.log(`Created new bus ${bus.busNumber} for driver ${driverName}`);

    res.status(201).json({
      success: true,
      message: 'New bus created and assigned to driver',
      data: bus,
      isExisting: false
    });

  } catch (error) {
    console.error('Error assigning bus to driver:', error);
    res.status(500).json({
      success: false,
      message: 'Error assigning bus to driver',
      error: error.message
    });
  }
});

// Create new bus (with authentication)
router.post('/', isAuthenticated, async (req, res) => {
  try {
    const {
      busNumber,
      routeNumber,
      driverId,
      driverName,
      driverLicenseNumber,
      route,
      capacity
    } = req.body;

    // Validate required fields
    if (!busNumber || !routeNumber || !driverId || !driverName || !route) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: busNumber, routeNumber, driverId, driverName, route'
      });
    }

    // Check if bus number already exists
    const existingBus = await Bus.findOne({
      busNumber: busNumber.toUpperCase()
    });

    if (existingBus) {
      return res.status(409).json({
        success: false,
        message: 'Bus number already exists'
      });
    }

    // Check if route number already exists
    const existingRoute = await Bus.findOne({
      routeNumber: routeNumber.toUpperCase()
    });

    if (existingRoute) {
      return res.status(409).json({
        success: false,
        message: 'Route number already exists'
      });
    }

    const bus = new Bus({
      busNumber: busNumber.toUpperCase(),
      routeNumber: routeNumber.toUpperCase(),
      driverId,
      driverName,
      driverLicenseNumber,
      route,
      capacity: capacity || 50
    });

    await bus.save();

    res.status(201).json({
      success: true,
      message: 'Bus created successfully',
      data: bus
    });

  } catch (error) {
    console.error('Error creating bus:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating bus',
      error: error.message
    });
  }
});

// Update existing buses with driver license numbers
router.post('/update-license-numbers', async (req, res) => {
  try {
    // Get all buses that don't have driverLicenseNumber or have empty/null values
    const buses = await Bus.find({
      $or: [
        { driverLicenseNumber: { $exists: false } },
        { driverLicenseNumber: null },
        { driverLicenseNumber: "" }
      ]
    }).populate('driverId', 'driverLicenseNumber');

    let updatedCount = 0;

    for (const bus of buses) {
      if (bus.driverId && bus.driverId.driverLicenseNumber) {
        bus.driverLicenseNumber = bus.driverId.driverLicenseNumber;
        bus.busNumber = bus.driverId.driverLicenseNumber; // Update bus number too
        await bus.save();
        updatedCount++;
        console.log(`Updated bus ${bus.busNumber} with license ${bus.driverLicenseNumber}`);
      }
    }

    res.json({
      success: true,
      message: `Updated ${updatedCount} buses with driver license numbers`,
      updatedCount
    });

  } catch (error) {
    console.error('Error updating license numbers:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating license numbers',
      error: error.message
    });
  }
});

// Update specific bus with driver license number
router.post('/update-bus-license/:busId', async (req, res) => {
  try {
    const { busId } = req.params;
    const { driverLicenseNumber } = req.body;

    if (!driverLicenseNumber) {
      return res.status(400).json({
        success: false,
        message: 'Driver license number is required'
      });
    }

    const bus = await Bus.findById(busId);
    if (!bus) {
      return res.status(404).json({
        success: false,
        message: 'Bus not found'
      });
    }

    bus.driverLicenseNumber = driverLicenseNumber;
    bus.busNumber = driverLicenseNumber; // Update bus number too
    await bus.save();

    res.json({
      success: true,
      message: `Updated bus ${bus.busNumber} with license ${driverLicenseNumber}`,
      bus: {
        _id: bus._id,
        busNumber: bus.busNumber,
        driverLicenseNumber: bus.driverLicenseNumber
      }
    });

  } catch (error) {
    console.error('Error updating bus license:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating bus license',
      error: error.message
    });
  }
});

// Update bus
router.put('/:id', async (req, res) => {
  try {
    const updates = req.body;
    delete updates._id; // Remove _id if present

    const bus = await Bus.findByIdAndUpdate(
      req.params.id,
      updates,
      { new: true, runValidators: true }
    );

    if (!bus) {
      return res.status(404).json({
        success: false,
        message: 'Bus not found'
      });
    }

    res.json({
      success: true,
      message: 'Bus updated successfully',
      data: bus
    });

  } catch (error) {
    console.error('Error updating bus:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating bus',
      error: error.message
    });
  }
});

// Toggle bus active status
router.patch('/:id/toggle-active', async (req, res) => {
  try {
    const bus = await Bus.findById(req.params.id);

    if (!bus) {
      return res.status(404).json({
        success: false,
        message: 'Bus not found'
      });
    }

    bus.isActive = !bus.isActive;
    await bus.save();

    // Emit status change to connected clients
    req.io.to(`bus_${bus.busNumber}`).emit('busStatusChange', {
      busNumber: bus.busNumber,
      isActive: bus.isActive,
      timestamp: new Date()
    });

    res.json({
      success: true,
      message: `Bus ${bus.isActive ? 'activated' : 'deactivated'} successfully`,
      data: { isActive: bus.isActive }
    });

  } catch (error) {
    console.error('Error toggling bus status:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating bus status',
      error: error.message
    });
  }
});

// Delete bus
router.delete('/:id', async (req, res) => {
  try {
    const bus = await Bus.findByIdAndDelete(req.params.id);

    if (!bus) {
      return res.status(404).json({
        success: false,
        message: 'Bus not found'
      });
    }

    // Delete associated tracking data
    await Tracking.deleteMany({ busId: req.params.id });

    res.json({
      success: true,
      message: 'Bus deleted successfully'
    });

  } catch (error) {
    console.error('Error deleting bus:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting bus',
      error: error.message
    });
  }
});

// Get bus tracking history
router.get('/:id/tracking-history', async (req, res) => {
  try {
    const { startDate, endDate, limit = 100 } = req.query;

    const query = { busId: req.params.id };

    if (startDate || endDate) {
      query.timestamp = {};
      if (startDate) query.timestamp.$gte = new Date(startDate);
      if (endDate) query.timestamp.$lte = new Date(endDate);
    }

    const trackingData = await Tracking.find(query)
      .sort({ timestamp: -1 })
      .limit(parseInt(limit))
      .lean();

    res.json({
      success: true,
      data: trackingData
    });

  } catch (error) {
    console.error('Error fetching tracking history:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching tracking history',
      error: error.message
    });
  }
});

// Get route with ETA calculation
router.post('/:id/route', async (req, res) => {
  try {
    const { userLocation } = req.body;

    if (!userLocation || !userLocation.lat || !userLocation.lng) {
      return res.status(400).json({
        success: false,
        message: 'User location is required'
      });
    }

    const bus = await Bus.findById(req.params.id);

    if (!bus) {
      return res.status(404).json({
        success: false,
        message: 'Bus not found'
      });
    }

    if (!bus.currentLocation.lat || !bus.currentLocation.lng) {
      return res.status(400).json({
        success: false,
        message: 'Bus location not available'
      });
    }

    const etaData = await routeService.calculateETA(
      {
        lat: bus.currentLocation.lat,
        lng: bus.currentLocation.lng
      },
      userLocation,
      bus.currentLocation.speed || 30
    );

    res.json({
      success: true,
      data: {
        busLocation: {
          lat: bus.currentLocation.lat,
          lng: bus.currentLocation.lng
        },
        userLocation,
        eta: etaData.success ? {
          arrivalTime: etaData.eta,
          minutesRemaining: etaData.etaMinutes,
          distance: etaData.distance,
          route: etaData.coordinates
        } : null,
        busInfo: {
          busNumber: bus.busNumber,
          driverName: bus.driverName,
          status: bus.status,
          speed: bus.currentLocation.speed
        }
      }
    });

  } catch (error) {
    console.error('Error calculating route:', error);
    res.status(500).json({
      success: false,
      message: 'Error calculating route',
      error: error.message
    });
  }
});

// Get nearby buses
router.post('/nearby', async (req, res) => {
  try {
    const { location, radiusKm = 10 } = req.body;

    if (!location || !location.lat || !location.lng) {
      return res.status(400).json({
        success: false,
        message: 'Location is required'
      });
    }

    const buses = await Bus.find({
      isActive: true,
      'currentLocation.lat': { $exists: true, $ne: null },
      'currentLocation.lng': { $exists: true, $ne: null }
    }).populate('driverId', 'name phone');

    // Filter buses within radius
    const nearbyBuses = buses.filter(bus => {
      const distance = routeService.calculateDistance(
        location,
        {
          lat: bus.currentLocation.lat,
          lng: bus.currentLocation.lng
        }
      );
      return distance <= radiusKm;
    }).map(bus => ({
      ...bus.toObject(),
      distance: routeService.calculateDistance(
        location,
        {
          lat: bus.currentLocation.lat,
          lng: bus.currentLocation.lng
        }
      )
    })).sort((a, b) => a.distance - b.distance);

    res.json({
      success: true,
      data: nearbyBuses
    });

  } catch (error) {
    console.error('Error finding nearby buses:', error);
    res.status(500).json({
      success: false,
      message: 'Error finding nearby buses',
      error: error.message
    });
  }
});

// module.exports = router;
export default router;