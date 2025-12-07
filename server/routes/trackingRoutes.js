import express from 'express';
import Tracking from '../models/Tracking.js';
import UserTracking from '../models/UserTracking.js';
import Bus from '../models/Bus.js';
import trackingService from '../services/trackingService.js';
import routeService from '../services/routeService.js';
const router = express.Router();

// Get tracking statistics
router.get('/stats', (req, res) => {
  try {
    const stats = trackingService.getTrackingStats();
    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    console.error('Error fetching tracking stats:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching tracking statistics',
      error: error.message
    });
  }
});

// Get active buses
router.get('/active-buses', async (req, res) => {
  try {
    const buses = await trackingService.getActiveBuses();
    res.json({
      success: true,
      data: buses
    });
  } catch (error) {
    console.error('Error fetching active buses:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching active buses',
      error: error.message
    });
  }
});

// Start tracking a bus (REST endpoint)
router.post('/start', async (req, res) => {
  try {
    const { userId, busNumber, userLocation, socketId } = req.body;

    if (!userId || !busNumber || !userLocation || !socketId) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: userId, busNumber, userLocation, socketId'
      });
    }

    const result = await trackingService.registerUserTracking(
      socketId,
      userId,
      busNumber,
      userLocation,
      req.io
    );

    res.json(result);

  } catch (error) {
    console.error('Error starting tracking:', error);
    res.status(500).json({
      success: false,
      message: 'Error starting bus tracking',
      error: error.message
    });
  }
});

// Stop tracking (REST endpoint)
router.post('/stop', async (req, res) => {
  try {
    const { socketId } = req.body;

    if (!socketId) {
      return res.status(400).json({
        success: false,
        message: 'Socket ID is required'
      });
    }

    await trackingService.handleDisconnection(socketId, req.io);

    res.json({
      success: true,
      message: 'Tracking stopped successfully'
    });

  } catch (error) {
    console.error('Error stopping tracking:', error);
    res.status(500).json({
      success: false,
      message: 'Error stopping tracking',
      error: error.message
    });
  }
});

// Update bus location (REST endpoint for testing)
router.post('/update-location', async (req, res) => {
  try {
    const { busId, location, speed, heading, accuracy } = req.body;

    if (!busId || !location || !location.lat || !location.lng) {
      return res.status(400).json({
        success: false,
        message: 'Bus ID and valid location are required'
      });
    }

    const locationData = {
      lat: parseFloat(location.lat),
      lng: parseFloat(location.lng),
      speed: speed ? parseFloat(speed) : 0,
      heading: heading ? parseFloat(heading) : 0,
      accuracy: accuracy ? parseFloat(accuracy) : 10
    };

    const result = await trackingService.updateBusLocation(busId, locationData, req.io);

    res.json(result);

  } catch (error) {
    console.error('Error updating location:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating bus location',
      error: error.message
    });
  }
});

// Get bus location history
router.get('/history/:busId', async (req, res) => {
  try {
    const { busId } = req.params;
    const { startDate, endDate, limit = 100 } = req.query;

    const query = { busId };

    if (startDate || endDate) {
      query.timestamp = {};
      if (startDate) query.timestamp.$gte = new Date(startDate);
      if (endDate) query.timestamp.$lte = new Date(endDate);
    }

    const trackingHistory = await Tracking.find(query)
      .sort({ timestamp: -1 })
      .limit(parseInt(limit))
      .populate('busId', 'busNumber driverName')
      .lean();

    res.json({
      success: true,
      data: trackingHistory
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

// Get current tracking sessions
router.get('/sessions', async (req, res) => {
  try {
    const { active = true, userId, busId } = req.query;

    const query = {};
    if (active !== undefined) query.isActive = active === 'true';
    if (userId) query.userId = userId;
    if (busId) query['watchingBus.busId'] = busId;

    const sessions = await UserTracking.find(query)
      .populate('userId', 'name email')
      .populate('watchingBus.busId', 'busNumber driverName currentLocation')
      .sort({ lastSeen: -1 })
      .lean();

    res.json({
      success: true,
      data: sessions
    });

  } catch (error) {
    console.error('Error fetching tracking sessions:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching tracking sessions',
      error: error.message
    });
  }
});

// Calculate ETA between two points
router.post('/calculate-eta', async (req, res) => {
  try {
    const { from, to, currentSpeed } = req.body;

    if (!from || !to || !from.lat || !from.lng || !to.lat || !to.lng) {
      return res.status(400).json({
        success: false,
        message: 'Valid from and to coordinates are required'
      });
    }

    const etaData = await routeService.calculateETA(
      { lat: parseFloat(from.lat), lng: parseFloat(from.lng) },
      { lat: parseFloat(to.lat), lng: parseFloat(to.lng) },
      currentSpeed ? parseFloat(currentSpeed) : 30
    );

    if (!etaData.success) {
      return res.status(400).json({
        success: false,
        message: 'Could not calculate ETA',
        error: etaData.error
      });
    }

    res.json({
      success: true,
      data: {
        eta: etaData.eta,
        minutesRemaining: etaData.etaMinutes,
        secondsRemaining: etaData.etaSeconds,
        distance: etaData.distance,
        route: etaData.coordinates
      }
    });

  } catch (error) {
    console.error('Error calculating ETA:', error);
    res.status(500).json({
      success: false,
      message: 'Error calculating ETA',
      error: error.message
    });
  }
});

// Get route between two points
router.post('/route', async (req, res) => {
  try {
    const { start, end, profile = 'driving-car' } = req.body;

    if (!start || !end || !start.lat || !start.lng || !end.lat || !end.lng) {
      return res.status(400).json({
        success: false,
        message: 'Valid start and end coordinates are required'
      });
    }

    const routeData = await routeService.getDirections(
      { lat: parseFloat(start.lat), lng: parseFloat(start.lng) },
      { lat: parseFloat(end.lat), lng: parseFloat(end.lng) },
      profile
    );

    res.json({
      success: routeData.success,
      data: routeData
    });

  } catch (error) {
    console.error('Error getting route:', error);
    res.status(500).json({
      success: false,
      message: 'Error getting route',
      error: error.message
    });
  }
});

// Get route for bus tracking (optimized for 3G - separate from ETA updates)
router.post('/route-for-tracking', async (req, res) => {
  try {
    const { busLocation, userLocation, busId } = req.body;

    if (!busLocation || !userLocation || !busLocation.lat || !busLocation.lng || !userLocation.lat || !userLocation.lng) {
      return res.status(400).json({
        success: false,
        message: 'Valid bus and user locations are required'
      });
    }

    // Get route data
    const routeData = await routeService.getDirections(
      { lat: parseFloat(busLocation.lat), lng: parseFloat(busLocation.lng) },
      { lat: parseFloat(userLocation.lat), lng: parseFloat(userLocation.lng) },
      'driving-car'
    );

    // Return optimized response with essential data only
    res.json({
      success: routeData.success,
      data: {
        coordinates: routeData.coordinates,
        distance: routeData.distance,
        duration: routeData.duration,
        fallback: routeData.fallback,
        busId: busId || null
      }
    });

  } catch (error) {
    console.error('Error getting tracking route:', error);
    res.status(500).json({
      success: false,
      message: 'Error getting tracking route',
      error: error.message
    });
  }
});

// Get live tracking data for a specific bus
router.get('/live/:busNumber', async (req, res) => {
  try {
    const { busNumber } = req.params;

    const bus = await Bus.findOne({
      busNumber: busNumber.toUpperCase(),
      isActive: true
    }).populate('driverId', 'name phone');

    if (!bus) {
      return res.status(404).json({
        success: false,
        message: 'Bus not found or inactive'
      });
    }

    // Get latest tracking data
    const latestTracking = await Tracking.findOne({ busId: bus._id })
      .sort({ timestamp: -1 })
      .lean();

    // Get users currently tracking this bus
    const trackingUsers = await UserTracking.find({
      'watchingBus.busId': bus._id,
      isActive: true
    }).countDocuments();

    res.json({
      success: true,
      data: {
        busInfo: {
          id: bus._id,
          busNumber: bus.busNumber,
          driverName: bus.driverName,
          status: bus.status,
          capacity: bus.capacity,
          route: bus.route
        },
        currentLocation: bus.currentLocation,
        latestTracking,
        activeTrackers: trackingUsers,
        isOnline: bus.currentLocation.lastUpdated &&
          (new Date() - new Date(bus.currentLocation.lastUpdated)) < 300000 // 5 minutes
      }
    });

  } catch (error) {
    console.error('Error fetching live tracking data:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching live tracking data',
      error: error.message
    });
  }
});

// Get heatmap data for bus routes
router.get('/heatmap/:busId', async (req, res) => {
  try {
    const { busId } = req.params;
    const { days = 7 } = req.query;

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(days));

    const heatmapData = await Tracking.find({
      busId,
      timestamp: { $gte: startDate }
    })
      .select('location timestamp')
      .lean();

    // Group by location (rounded to reduce data points)
    const locationCounts = {};

    heatmapData.forEach(point => {
      const roundedLat = Math.round(point.location.lat * 1000) / 1000;
      const roundedLng = Math.round(point.location.lng * 1000) / 1000;
      const key = `${roundedLat},${roundedLng}`;

      if (locationCounts[key]) {
        locationCounts[key].count++;
      } else {
        locationCounts[key] = {
          lat: roundedLat,
          lng: roundedLng,
          count: 1
        };
      }
    });

    const heatmapPoints = Object.values(locationCounts)
      .filter(point => point.count > 2) // Filter out low-frequency points
      .sort((a, b) => b.count - a.count);

    res.json({
      success: true,
      data: heatmapPoints
    });

  } catch (error) {
    console.error('Error generating heatmap data:', error);
    res.status(500).json({
      success: false,
      message: 'Error generating heatmap data',
      error: error.message
    });
  }
});

// Analytics endpoint - tracking patterns
router.get('/analytics/:busId', async (req, res) => {
  try {
    const { busId } = req.params;
    const { period = 'week' } = req.query;

    let startDate = new Date();
    switch (period) {
      case 'day':
        startDate.setDate(startDate.getDate() - 1);
        break;
      case 'week':
        startDate.setDate(startDate.getDate() - 7);
        break;
      case 'month':
        startDate.setMonth(startDate.getMonth() - 1);
        break;
      default:
        startDate.setDate(startDate.getDate() - 7);
    }

    const bus = await Bus.findById(busId);
    if (!bus) {
      return res.status(404).json({
        success: false,
        message: 'Bus not found'
      });
    }

    // Get tracking data
    const trackingData = await Tracking.find({
      busId,
      timestamp: { $gte: startDate }
    }).sort({ timestamp: 1 });

    // Calculate analytics
    const analytics = {
      totalDistance: 0,
      averageSpeed: 0,
      maxSpeed: 0,
      activeHours: 0,
      stoppages: 0,
      routeEfficiency: 0
    };

    if (trackingData.length > 0) {
      // Calculate total distance
      for (let i = 1; i < trackingData.length; i++) {
        const prev = trackingData[i - 1];
        const curr = trackingData[i];
        const distance = routeService.calculateDistance(
          prev.location,
          curr.location
        );
        analytics.totalDistance += distance;
      }

      // Calculate average and max speed
      const speeds = trackingData.map(d => d.speed).filter(s => s > 0);
      if (speeds.length > 0) {
        analytics.averageSpeed = speeds.reduce((a, b) => a + b, 0) / speeds.length;
        analytics.maxSpeed = Math.max(...speeds);
      }

      // Calculate active hours (time between first and last tracking point)
      const firstPoint = trackingData[0].timestamp;
      const lastPoint = trackingData[trackingData.length - 1].timestamp;
      analytics.activeHours = (lastPoint - firstPoint) / (1000 * 60 * 60);

      // Count stoppages (speed < 2 km/h for more than 2 minutes)
      let stoppageStart = null;
      for (const point of trackingData) {
        if (point.speed < 2) {
          if (!stoppageStart) stoppageStart = point.timestamp;
        } else {
          if (stoppageStart) {
            const stoppageDuration = (point.timestamp - stoppageStart) / (1000 * 60);
            if (stoppageDuration > 2) {
              analytics.stoppages++;
            }
            stoppageStart = null;
          }
        }
      }
    }

    res.json({
      success: true,
      data: {
        busNumber: bus.busNumber,
        period,
        analytics,
        dataPoints: trackingData.length
      }
    });

  } catch (error) {
    console.error('Error generating analytics:', error);
    res.status(500).json({
      success: false,
      message: 'Error generating analytics',
      error: error.message
    });
  }
});

// Cleanup old tracking data
router.delete('/cleanup', async (req, res) => {
  try {
    const { days = 30 } = req.query;
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - parseInt(days));

    const result = await Tracking.deleteMany({
      timestamp: { $lt: cutoffDate }
    });

    const userResult = await UserTracking.deleteMany({
      lastSeen: { $lt: cutoffDate },
      isActive: false
    });

    res.json({
      success: true,
      message: 'Cleanup completed',
      data: {
        trackingRecordsDeleted: result.deletedCount,
        userSessionsDeleted: userResult.deletedCount
      }
    });

  } catch (error) {
    console.error('Error during cleanup:', error);
    res.status(500).json({
      success: false,
      message: 'Error during cleanup',
      error: error.message
    });
  }
});

// module.exports = router;
export default router;
