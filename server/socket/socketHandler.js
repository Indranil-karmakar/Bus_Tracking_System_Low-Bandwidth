import trackingService from '../services/trackingService.js';
import Bus from '../models/Bus.js';

const socketHandler = (io) => {
  console.log('🔌 Socket.io server initialized');

  // Start periodic cleanup
  trackingService.startPeriodicCleanup();

  io.on('connection', (socket) => {
    console.log(`📱 Client connected: ${socket.id}`);

    // Driver connection
    socket.on('driver_connect', async (data) => {
      try {
        const { busId } = data;
        
        console.log('🚌 Driver connect request:', { busId, data });
        
        if (!busId) {
          socket.emit('error', {
            message: 'Bus ID is required',
            context: 'driver_connect',
            requiredFields: ['busId'],
            received: data
          });
          return;
        }

        const result = await trackingService.registerDriver(socket.id, busId, io);
        console.log('🚌 Driver registration result:', result);
        socket.emit('driver_registered', result);
        
        // Notify all users that a new bus is online
        io.emit('busOnline', {
          busId: result.busInfo.busId,
          bus: {
            _id: result.busInfo.busId,
            busNumber: result.busInfo.busNumber,
            driverName: result.busInfo.driverName,
            currentLocation: result.busInfo.currentLocation,
            status: 'stopped',
            isOnline: true
          }
        });
        
        console.log(`🚌 Driver connected for bus ${result.busInfo.busNumber}`);
        
      } catch (error) {
        console.error('Driver connection error:', error.message);
        socket.emit('error', { 
          message: error.message,
          context: 'driver_connect',
          error: error.name
        });
      }
    });

    // Driver sends location update
    socket.on('location_update', async (data) => {
      try {
        console.log('📍 Received location update:', data);
        const { busId, location, speed, heading, accuracy } = data;
        
        // Enhanced validation
        const requiredFields = ['busId', 'location'];
        const missingFields = [];
        
        if (!busId) missingFields.push('busId');
        if (!location) missingFields.push('location');
        
        if (missingFields.length > 0) {
          socket.emit('error', {
            message: 'Missing required data',
            context: 'location_update',
            requiredFields: requiredFields,
            missingFields: missingFields,
            received: data
          });
          return;
        }

        if (!location.lat || !location.lng) {
          socket.emit('error', {
            message: 'Invalid location coordinates',
            context: 'location_update',
            requiredFields: ['location.lat', 'location.lng'],
            received: { location }
          });
          return;
        }

        // Validate coordinate types
        if (typeof location.lat !== 'number' && isNaN(parseFloat(location.lat))) {
          socket.emit('error', {
            message: 'Location latitude must be a valid number',
            context: 'location_update',
            requiredFields: ['location.lat (number)'],
            received: { location }
          });
          return;
        }

        if (typeof location.lng !== 'number' && isNaN(parseFloat(location.lng))) {
          socket.emit('error', {
            message: 'Location longitude must be a valid number',
            context: 'location_update',
            requiredFields: ['location.lng (number)'],
            received: { location }
          });
          return;
        }

        const locationData = {
          lat: parseFloat(location.lat),
          lng: parseFloat(location.lng),
          speed: speed ? parseFloat(speed) : 0,
          heading: heading ? parseFloat(heading) : 0,
          accuracy: accuracy ? parseFloat(accuracy) : 10
        };

        const result = await trackingService.updateBusLocation(busId, locationData, io);
        
        socket.emit('location_updated', {
          success: true,
          message: result.message,
          usersNotified: result.usersNotified,
          timestamp: new Date()
        });
        
        // Always notify users about location updates and GPS status
        const bus = await Bus.findById(busId);
        if (bus) {
          console.log(`📡 Bus ${bus.busNumber} GPS status: ${bus.currentLocation.isGpsActive}`);
          
          if (bus.currentLocation.isGpsActive) {
            // Notify all users that this bus now has GPS
            io.emit('busGpsActivated', {
              busId: bus._id,
              busNumber: bus.busNumber,
              driverName: bus.driverName,
              currentLocation: bus.currentLocation,
              timestamp: new Date()
            });
            console.log(`📡 Notified users that GPS is active for bus ${bus.busNumber}`);
          }
          
          // Also emit a general location update for all users
          io.emit('busLocationUpdate', {
            busId: bus._id,
            busNumber: bus.busNumber,
            driverName: bus.driverName,
            currentLocation: bus.currentLocation,
            isGpsActive: bus.currentLocation.isGpsActive,
            timestamp: new Date()
          });
        }

      } catch (error) {
        console.error('Location update error:', error.message);
        socket.emit('error', { 
          message: error.message,
          context: 'location_update',
          error: error.name
        });
      }
    });

    // User starts tracking a bus
    socket.on('track_bus', async (data) => {
      try {
        const { userId, busNumber, location } = data;
        
        // Enhanced validation with detailed error messages
        const requiredFields = ['userId', 'busNumber', 'location'];
        const missingFields = [];
        
        if (!userId) missingFields.push('userId');
        if (!busNumber) missingFields.push('busNumber');
        if (!location) missingFields.push('location');
        
        if (missingFields.length > 0) {
          socket.emit('error', {
            message: 'Missing required data',
            context: 'track_bus',
            requiredFields: requiredFields,
            missingFields: missingFields,
            received: data
          });
          return;
        }

        // Validate location data
        if (!location.lat || !location.lng) {
          socket.emit('error', {
            message: 'Invalid location data',
            context: 'track_bus',
            requiredFields: ['location.lat', 'location.lng'],
            received: { location }
          });
          return;
        }

        const result = await trackingService.registerUserTracking(
          socket.id, 
          userId, 
          busNumber, 
          location, 
          io
        );
        
        socket.emit('tracking_started', result);
        console.log(`👤 User ${userId} started tracking bus ${busNumber}`);
        
      } catch (error) {
        console.error('Track bus error:', error.message);
        socket.emit('error', { 
          message: error.message,
          context: 'track_bus',
          error: error.name
        });
      }
    });

    // User updates their location
    socket.on('user_location_update', async (data) => {
      try {
        const { location } = data;
        
        // Enhanced validation
        if (!location) {
          socket.emit('error', {
            message: 'Missing location data',
            context: 'user_location_update',
            requiredFields: ['location'],
            received: data
          });
          return;
        }
        
        if (!location.lat || !location.lng) {
          socket.emit('error', {
            message: 'Invalid location coordinates',
            context: 'user_location_update',
            requiredFields: ['location.lat', 'location.lng'],
            received: { location }
          });
          return;
        }

        // Validate coordinate types and ranges
        if (typeof location.lat !== 'number' || typeof location.lng !== 'number') {
          socket.emit('error', {
            message: 'Location coordinates must be numbers',
            context: 'user_location_update',
            requiredFields: ['location.lat (number)', 'location.lng (number)'],
            received: { location }
          });
          return;
        }

        if (location.lat < -90 || location.lat > 90 || location.lng < -180 || location.lng > 180) {
          socket.emit('error', {
            message: 'Location coordinates out of valid range',
            context: 'user_location_update',
            requiredFields: ['location.lat (-90 to 90)', 'location.lng (-180 to 180)'],
            received: { location }
          });
          return;
        }

        await trackingService.updateUserLocation(socket.id, location, io);
        
      } catch (error) {
        console.error('User location update error:', error.message);
        socket.emit('error', { 
          message: error.message,
          context: 'user_location_update',
          error: error.name
        });
      }
    });

    // Stop tracking
    socket.on('stop_tracking', async () => {
      try {
        await trackingService.handleDisconnection(socket.id, io);
        socket.emit('tracking_stopped', { message: 'Tracking stopped successfully' });
        
      } catch (error) {
        console.error('Stop tracking error:', error.message);
        socket.emit('error', { message: error.message });
      }
    });

    // Get active buses
    socket.on('get_active_buses', async () => {
      try {
        const buses = await trackingService.getActiveBuses();
        socket.emit('active_buses', { buses });
        
      } catch (error) {
        console.error('Get active buses error:', error.message);
        socket.emit('error', { message: error.message });
      }
    });

    // Get tracking stats (for admin)
    socket.on('get_tracking_stats', () => {
      try {
        const stats = trackingService.getTrackingStats();
        socket.emit('tracking_stats', stats);
        
      } catch (error) {
        console.error('Get tracking stats error:', error.message);
        socket.emit('error', { message: error.message });
      }
    });

    // Heartbeat to keep connection alive
    socket.on('heartbeat', () => {
      socket.emit('heartbeat_ack', { timestamp: new Date() });
    });

    // Handle disconnection
    socket.on('disconnect', async (reason) => {
      console.log(`📱 Client disconnected: ${socket.id}, Reason: ${reason}`);
      
      try {
        await trackingService.handleDisconnection(socket.id, io);
      } catch (error) {
        console.error('Disconnection handling error:', error.message);
      }
    });

    // Error handling
    socket.on('error', (error) => {
      console.error(`Socket error for ${socket.id}:`, error);
    });
  });

  // Periodic stats broadcast (every 30 seconds)
  setInterval(() => {
    const stats = trackingService.getTrackingStats();
    io.emit('system_stats', {
      ...stats,
      timestamp: new Date()
    });
  }, 30000);

  return io;
};

// module.exports = socketHandler;
export default socketHandler;