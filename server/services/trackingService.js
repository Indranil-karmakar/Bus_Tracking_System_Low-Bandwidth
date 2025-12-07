import Bus from '../models/Bus.js';
import Tracking from '../models/Tracking.js';
import UserTracking from '../models/UserTracking.js';
import routeService from './routeService.js';

class TrackingService {
    constructor() {
        this.activeDrivers = new Map(); // busId -> socket info
        this.activeUsers = new Map();   // socketId -> user info
    }

    /**
     * Update bus location from driver
     * @param {string} busId - Bus ID
     * @param {Object} locationData - {lat, lng, speed, heading, accuracy}
     * @param {Object} io - Socket.io instance
     * @returns {Promise<Object>} Update result
     */
    async updateBusLocation(busId, locationData, io) {
        try {
            console.log(`🎯 Updating bus location for ${busId}:`, locationData);
            // Find and update bus
            const bus = await Bus.findById(busId);
            if (!bus) {
                throw new Error('Bus not found');
            }

            // Update bus current location (this will set isGpsActive to true)
            await bus.updateLocation(locationData);
            
            // Reload the bus to get the updated data
            const updatedBus = await Bus.findById(busId);
            console.log(`🎯 Location updated for bus ${updatedBus.busNumber}, GPS active: ${updatedBus.currentLocation.isGpsActive}`);
            console.log(`🎯 Updated bus location:`, updatedBus.currentLocation);

            // Save tracking history
            const trackingRecord = new Tracking({
                busId: bus._id,
                busNumber: bus.busNumber,
                location: {
                    lat: locationData.lat,
                    lng: locationData.lng
                },
                speed: locationData.speed || 0,
                heading: locationData.heading || 0,
                accuracy: locationData.accuracy || 10
            });
            await trackingRecord.save();

            // Update bus status based on speed
            const newStatus = locationData.speed > 2 ? 'moving' : 'stopped';
            if (bus.status !== newStatus) {
                bus.status = newStatus;
                await bus.save();
            }

            // Get users tracking this bus
            const trackingUsers = await UserTracking.find({
                'watchingBus.busId': busId,
                isActive: true
            }).populate('userId', 'name email');

            // Calculate ETA for each tracking user
            const locationUpdatePromises = trackingUsers.map(async (userTracking) => {
                try {
                    const etaData = await routeService.calculateETA(
                        { lat: locationData.lat, lng: locationData.lng },
                        { lat: userTracking.location.lat, lng: userTracking.location.lng },
                        locationData.speed || 30
                    );

                    const updatePayload = {
                        busId: bus._id,
                        busNumber: bus.busNumber,
                        location: {
                            lat: locationData.lat,
                            lng: locationData.lng
                        },
                        speed: locationData.speed || 0,
                        heading: locationData.heading || 0,
                        status: newStatus,
                        eta: etaData.success ? {
                            arrivalTime: etaData.eta,
                            minutesRemaining: etaData.etaMinutes,
                            secondsRemaining: etaData.etaSeconds,
                            distance: etaData.distance,
                            // Removed route coordinates to reduce payload size for 3G optimization
                            // Route coordinates can be fetched separately via /api/tracking/route endpoint
                            hasRoute: etaData.coordinates && etaData.coordinates.length > 2
                        } : null,
                        timestamp: new Date()
                    };

                    // Emit to specific user
                    io.to(userTracking.socketId).emit('busLocationUpdate', updatePayload);

                    return { success: true, userId: userTracking.userId };
                } catch (error) {
                    console.error(`Error updating ETA for user ${userTracking.userId}:`, error.message);
                    return { success: false, userId: userTracking.userId, error: error.message };
                }
            });

            await Promise.all(locationUpdatePromises);

            // Emit general bus update to bus tracking room
            io.to(`bus_${bus.busNumber}`).emit('busUpdate', {
                busId: bus._id,
                busNumber: bus.busNumber,
                location: {
                    lat: locationData.lat,
                    lng: locationData.lng
                },
                speed: locationData.speed || 0,
                status: newStatus,
                timestamp: new Date()
            });

            return {
                success: true,
                message: 'Location updated successfully',
                usersNotified: trackingUsers.length,
                busStatus: newStatus
            };

        } catch (error) {
            console.error('Error updating bus location:', error);
            throw error;
        }
    }

    /**
     * Register user for bus tracking
     * @param {string} socketId - Socket ID
     * @param {string} userId - User ID
     * @param {string} busNumber - Bus number to track
     * @param {Object} userLocation - {lat, lng}
     * @param {Object} io - Socket.io instance
     * @returns {Promise<Object>} Registration result
     */
    async registerUserTracking(socketId, userId, busNumber, userLocation, io) {
        try {
            // Find the bus
            const bus = await Bus.findOne({ busNumber: busNumber.toUpperCase(), isActive: true });
            if (!bus) {
                throw new Error(`Bus ${busNumber} not found or inactive`);
            }

            // Remove any existing tracking for this user
            await UserTracking.deleteMany({ userId });

            // Create new user tracking record
            const userTracking = new UserTracking({
                userId,
                socketId,
                location: userLocation,
                watchingBus: {
                    busId: bus._id,
                    busNumber: bus.busNumber
                }
            });
            await userTracking.save();

            // Join socket to bus room
            const socket = io.sockets.sockets.get(socketId);
            if (socket) {
                socket.join(`bus_${bus.busNumber}`);
            }

            // Store in active users map
            this.activeUsers.set(socketId, {
                userId,
                busId: bus._id,
                busNumber: bus.busNumber,
                location: userLocation
            });

            // Calculate initial ETA if bus has location
            let initialETA = null;
            if (bus.currentLocation.lat && bus.currentLocation.lng) {
                const etaData = await routeService.calculateETA(
                    { lat: bus.currentLocation.lat, lng: bus.currentLocation.lng },
                    userLocation,
                    bus.currentLocation.speed || 30
                );

                if (etaData.success) {
                    initialETA = {
                        arrivalTime: etaData.eta,
                        minutesRemaining: etaData.etaMinutes,
                        secondsRemaining: etaData.etaSeconds,
                        distance: etaData.distance,
                        route: etaData.coordinates
                    };
                }
            }

            return {
                success: true,
                message: `Now tracking bus ${bus.busNumber}`,
                busInfo: {
                    busId: bus._id,
                    busNumber: bus.busNumber,
                    driverName: bus.driverName,
                    currentLocation: bus.currentLocation,
                    status: bus.status,
                    route: bus.route,
                    eta: initialETA
                }
            };

        } catch (error) {
            console.error('Error registering user tracking:', error);
            throw error;
        }
    }

    /**
     * Update user location
     * @param {string} socketId - Socket ID
     * @param {Object} location - {lat, lng}
     * @param {Object} io - Socket.io instance
     * @returns {Promise<Object>} Update result
     */
    async updateUserLocation(socketId, location, io) {
        try {
            const userTracking = await UserTracking.findOne({ socketId, isActive: true });
            if (!userTracking) {
                throw new Error('User tracking session not found');
            }

            // Update user location
            userTracking.location = location;
            userTracking.lastSeen = new Date();
            await userTracking.save();

            // Update active users map
            if (this.activeUsers.has(socketId)) {
                const userData = this.activeUsers.get(socketId);
                userData.location = location;
                this.activeUsers.set(socketId, userData);
            }

            // Recalculate ETA if bus is active
            const bus = await Bus.findById(userTracking.watchingBus.busId);
            if (bus && bus.currentLocation.lat && bus.currentLocation.lng) {
                const etaData = await routeService.calculateETA(
                    { lat: bus.currentLocation.lat, lng: bus.currentLocation.lng },
                    location,
                    bus.currentLocation.speed || 30
                );

                if (etaData.success) {
                    const updatedETA = {
                        arrivalTime: etaData.eta,
                        minutesRemaining: etaData.etaMinutes,
                        secondsRemaining: etaData.etaSeconds,
                        distance: etaData.distance,
                        route: etaData.coordinates
                    };

                    // Emit updated ETA to user
                    io.to(socketId).emit('etaUpdate', {
                        busNumber: bus.busNumber,
                        eta: updatedETA,
                        userLocation: location,
                        timestamp: new Date()
                    });
                }
            }

            return {
                success: true,
                message: 'User location updated successfully'
            };

        } catch (error) {
            console.error('Error updating user location:', error);
            throw error;
        }
    }

    /**
     * Register driver (bus) as active
     * @param {string} socketId - Socket ID
     * @param {string} busId - Bus ID
     * @param {Object} io - Socket.io instance
     * @returns {Promise<Object>} Registration result
     */
    async registerDriver(socketId, busId, io) {
        try {
            // Check if busId is a valid MongoDB ObjectId
            if (!busId || !/^[0-9a-fA-F]{24}$/.test(busId)) {
                console.error(`Invalid ObjectId format: ${busId}`);
                throw new Error(`Invalid ObjectId format: ${busId}`);
            }
            
            // Additional check: prevent any bus creation attempts
            console.log(`🚫 Bus creation is disabled. Only existing buses can be registered.`);
            
            // Try to find the bus by its ID (frontend sends actual bus ID)
            let bus = await Bus.findById(busId);
            console.log(`🔍 Looking for bus with ID: ${busId}`);
            if (bus) {
                console.log(`✅ Found existing bus:`, {
                    busNumber: bus.busNumber,
                    driverLicenseNumber: bus.driverLicenseNumber,
                    driverName: bus.driverName
                });
                
                // If bus exists but doesn't have driver license number, try to get it from driver
                if (!bus.driverLicenseNumber && bus.driverId) {
                    try {
                        const { User } = await import('../models/usermodel.js');
                        const driver = await User.findById(bus.driverId);
                        if (driver && driver.driverLicenseNumber) {
                            bus.driverLicenseNumber = driver.driverLicenseNumber;
                            bus.busNumber = driver.driverLicenseNumber; // Update bus number too
                            await bus.save();
                            console.log(`📝 Updated existing bus ${bus.busNumber} with license ${driver.driverLicenseNumber}`);
                        }
                    } catch (driverError) {
                        console.log('Could not update bus with driver license:', driverError.message);
                    }
                }
            } else {
                console.log(`❌ Bus not found for ID: ${busId}`);
            }
            
            // If bus not found, throw error - no fallback system
            if (!bus) {
                throw new Error(`Bus with ID ${busId} not found. Please ensure the bus exists and is properly configured.`);
            }

            // Mark bus as active; clear any stale location and wait for real GPS
            bus.isActive = true;
            bus.currentLocation.isGpsActive = false; // GPS will be activated when first location update is received
            bus.currentLocation.lat = null;
            bus.currentLocation.lng = null;
            await bus.save();

            // Store in active drivers map
            this.activeDrivers.set(busId, {
                socketId,
                busNumber: bus.busNumber,
                driverName: bus.driverName,
                connectedAt: new Date()
            });

            // Join driver to their bus room
            const socket = io.sockets.sockets.get(socketId);
            if (socket) {
                socket.join(`driver_${bus.busNumber}`);
            }

            return {
                success: true,
                message: `Driver registered for bus ${bus.busNumber}`,
                busInfo: {
                    busId: bus._id,
                    busNumber: bus.busNumber,
                    route: bus.route,
                    currentLocation: bus.currentLocation
                }
            };

        } catch (error) {
            console.error('Error registering driver:', error);
            throw error;
        }
    }

    /**
     * Handle user/driver disconnection
     * @param {string} socketId - Socket ID
     * @param {Object} io - Socket.io instance
     */
    async handleDisconnection(socketId, io) {
        try {
            // Check if it's a driver
            for (const [busId, driverInfo] of this.activeDrivers.entries()) {
                if (driverInfo.socketId === socketId) {
                    // Mark bus as inactive
                    await Bus.findByIdAndUpdate(busId, { isActive: false });
                    this.activeDrivers.delete(busId);

                    console.log(`Driver disconnected from bus ${driverInfo.busNumber}`);

                    // Notify users tracking this bus
                    io.to(`bus_${driverInfo.busNumber}`).emit('busOffline', {
                        busNumber: driverInfo.busNumber,
                        message: 'Bus went offline',
                        timestamp: new Date()
                    });
                    break;
                }
            }

            // Check if it's a user
            if (this.activeUsers.has(socketId)) {
                const userData = this.activeUsers.get(socketId);

                // Mark user tracking as inactive
                await UserTracking.updateOne(
                    { socketId },
                    { isActive: false, lastSeen: new Date() }
                );

                this.activeUsers.delete(socketId);
                console.log(`User disconnected from tracking bus ${userData.busNumber}`);
            }

        } catch (error) {
            console.error('Error handling disconnection:', error);
        }
    }

    /**
     * Get all active buses (only buses with active drivers connected)
     * @returns {Promise<Array>} Active buses with connected drivers
     */
    async getActiveBuses() {
        try {
            // Get all active driver bus IDs from the map
            const activeBusIds = Array.from(this.activeDrivers.keys());
            
            console.log(`🔍 Checking active drivers: ${activeBusIds.length} drivers connected`);
            console.log('Active driver bus IDs (raw):', activeBusIds);
            console.log('Active drivers map:', this.activeDrivers);
            
            if (activeBusIds.length === 0) {
                console.log('❌ No active drivers connected, returning empty buses list');
                return [];
            }

            // Convert string IDs to ObjectIds for MongoDB query
            const mongoose = await import('mongoose');
            const objectIds = activeBusIds.map(id => {
                try {
                    return new mongoose.default.Types.ObjectId(id);
                } catch (error) {
                    console.error(`❌ Invalid ObjectId: ${id}`, error.message);
                    return null;
                }
            }).filter(id => id !== null);

            console.log('🔍 Converted ObjectIds for query:', objectIds);
            console.log('🔍 ObjectId count:', objectIds.length);

            // Fetch all buses that match active driver IDs
            const buses = await Bus.find({ 
                _id: { $in: objectIds }
            })
                .populate('driverId', 'driverLicenseNumber fullname email phoneNumber')
                .select('busNumber driverName driverLicenseNumber driverId currentLocation status route capacity isActive')
                .lean(false);

            console.log(`🔍 Raw database query result:`, buses.length, 'buses found');
            buses.forEach((bus, index) => {
                console.log(`🚌 Raw Bus ${index + 1}:`, {
                    _id: bus._id?.toString(),
                    busNumber: bus.busNumber,
                    driverName: bus.driverName,
                    driverLicenseNumber: bus.driverLicenseNumber,
                    driverId: bus.driverId,
                    driverIdPopulated: bus.driverId ? {
                        _id: bus.driverId._id?.toString(),
                        driverLicenseNumber: bus.driverId.driverLicenseNumber,
                        fullname: bus.driverId.fullname
                    } : null,
                    currentLocation: bus.currentLocation,
                    isActive: bus.isActive
                });
            });

            // If no buses found in database but we have active drivers, create fallback buses
            if (buses.length === 0 && activeBusIds.length > 0) {
                console.log('⚠️ No buses found in database, creating fallback buses from active drivers map');
                const fallbackBuses = activeBusIds.map(busId => {
                    const activeDriverInfo = this.activeDrivers.get(busId);
                    if (activeDriverInfo) {
                        console.log(`🔄 Creating fallback bus for ${busId}:`, activeDriverInfo);
                        return {
                            id: busId,
                            busNumber: activeDriverInfo.busNumber || 'N/A',
                            driverName: activeDriverInfo.driverName || 'Unknown Driver',
                            driverLicenseNumber: activeDriverInfo.busNumber || 'N/A',
                            gpsStatus: 'inactive',
                            hasValidGps: false,
                            lat: null,
                            lng: null,
                            isGpsActive: false,
                            lastUpdated: null,
                            // Additional fields for compatibility
                            _id: busId,
                            driverId: null,
                            currentLocation: { lat: null, lng: null, speed: 0, heading: 0, accuracy: null, isGpsActive: false },
                            status: 'stopped',
                            route: { name: 'Unknown Route' },
                            capacity: 50,
                            isActive: true,
                            isOnline: true
                        };
                    }
                    return null;
                }).filter(bus => bus !== null);
                
                console.log(`🔄 Created ${fallbackBuses.length} fallback buses`);
                return fallbackBuses;
            }

            // If we have buses but some active drivers are not in the database, add them as fallback
            if (buses.length > 0 && buses.length < activeBusIds.length) {
                console.log(`⚠️ Found ${buses.length} buses in DB but ${activeBusIds.length} active drivers. Adding missing drivers as fallback.`);
                
                const foundBusIds = buses.map(bus => bus._id.toString());
                const missingBusIds = activeBusIds.filter(id => !foundBusIds.includes(id));
                
                console.log(`🔍 Missing bus IDs:`, missingBusIds);
                
                const additionalFallbackBuses = missingBusIds.map(busId => {
                    const activeDriverInfo = this.activeDrivers.get(busId);
                    if (activeDriverInfo) {
                        console.log(`🔄 Adding fallback bus for missing ${busId}:`, activeDriverInfo);
                        return {
                            id: busId,
                            busNumber: activeDriverInfo.busNumber || 'N/A',
                            driverName: activeDriverInfo.driverName || 'Unknown Driver',
                            driverLicenseNumber: activeDriverInfo.busNumber || 'N/A',
                            gpsStatus: 'inactive',
                            hasValidGps: false,
                            lat: null,
                            lng: null,
                            isGpsActive: false,
                            lastUpdated: null,
                            // Additional fields for compatibility
                            _id: busId,
                            driverId: null,
                            currentLocation: { lat: null, lng: null, speed: 0, heading: 0, accuracy: null, isGpsActive: false },
                            status: 'stopped',
                            route: { name: 'Unknown Route' },
                            capacity: 50,
                            isActive: true,
                            isOnline: true
                        };
                    }
                    return null;
                }).filter(bus => bus !== null);
                
                // Add fallback buses to the main buses array
                buses.push(...additionalFallbackBuses);
                console.log(`🔄 Added ${additionalFallbackBuses.length} additional fallback buses`);
            }

            // Log summary of found buses
            console.log(`🔍 Found ${buses.length} buses in database matching active drivers`);
            buses.forEach((bus, index) => {
                console.log(`🚌 Database Bus ${index + 1}:`, {
                    _id: bus._id?.toString(),
                    busNumber: bus.busNumber,
                    driverName: bus.driverName,
                    driverLicenseNumber: bus.driverLicenseNumber,
                    isActive: bus.isActive,
                    currentLocation: bus.currentLocation ? {
                        lat: bus.currentLocation.lat,
                        lng: bus.currentLocation.lng,
                        isGpsActive: bus.currentLocation.isGpsActive
                    } : 'No location data'
                });
            });

            // Process buses and merge with active driver info
            const processedBuses = buses
                .filter(bus => bus && bus._id) // Filter out undefined buses
                .map(bus => {
                    try {
                        // Safely get bus ID string
                        const busIdString = bus._id?.toString();
                        if (!busIdString) {
                            console.error(`❌ Bus has no valid _id:`, bus);
                            return null;
                        }
                        
                        // Get active driver info from the map
                        const activeDriverInfo = this.activeDrivers.get(busIdString);
                        
                        console.log(`🔍 Processing bus ${bus.busNumber || 'Unknown'}:`, {
                            busIdString: busIdString,
                            activeDriverInfo: activeDriverInfo,
                            databaseBus: {
                                _id: bus._id?.toString(),
                                busNumber: bus.busNumber,
                                driverName: bus.driverName,
                                driverLicenseNumber: bus.driverLicenseNumber,
                                driverId: bus.driverId
                            }
                        });
                        
                        // Extract driver information with priority: populated driverId > bus fields > activeDriverInfo
                        const driverInfo = bus.driverId;
                        const driverLicenseNumber = driverInfo?.driverLicenseNumber || 
                                                 bus.driverLicenseNumber || 
                                                 bus.busNumber || 
                                                 'N/A';
                        const driverName = driverInfo?.fullname || 
                                         bus.driverName || 
                                         activeDriverInfo?.driverName ||
                                         'Unknown Driver';
                        
                        // Check GPS status
                        const hasValidGps = bus.currentLocation && 
                            bus.currentLocation.lat !== null && 
                            bus.currentLocation.lng !== null &&
                            bus.currentLocation.isGpsActive === true;
                        
                        const gpsStatus = hasValidGps ? 'active' : 'inactive';
                        
                        console.log(`🔍 Driver info resolved:`, {
                            driverName: driverName,
                            driverLicenseNumber: driverLicenseNumber,
                            source: driverInfo ? 'populatedDriverId' : (bus.driverName ? 'busFields' : 'activeDriverMap'),
                            gpsStatus: gpsStatus,
                            hasValidGps: hasValidGps
                        });
                        
                        // Create clean bus object with all required fields for frontend
                        const cleanBus = {
                            id: bus._id?.toString(),
                            busNumber: bus.busNumber || 'N/A',
                            driverName: driverName,
                            driverLicenseNumber: driverLicenseNumber,
                            gpsStatus: gpsStatus,
                            hasValidGps: hasValidGps,
                            lat: bus.currentLocation?.lat || null,
                            lng: bus.currentLocation?.lng || null,
                            isGpsActive: bus.currentLocation?.isGpsActive || false,
                            lastUpdated: bus.currentLocation?.lastUpdated || null,
                            // Additional fields for compatibility
                            _id: bus._id,
                            driverId: driverInfo?._id || bus.driverId,
                            currentLocation: bus.currentLocation || { lat: null, lng: null, speed: 0, heading: 0, accuracy: null, isGpsActive: false },
                            status: bus.status || 'stopped',
                            route: bus.route || { name: 'Unknown Route' },
                            capacity: bus.capacity || 50,
                            isActive: bus.isActive || false,
                            isOnline: true
                        };
                        
                        console.log(`✅ Clean bus object created:`, {
                            busNumber: cleanBus.busNumber,
                            driverLicenseNumber: cleanBus.driverLicenseNumber,
                            driverName: cleanBus.driverName,
                            gpsStatus: cleanBus.gpsStatus,
                            hasValidGps: cleanBus.hasValidGps
                        });
                        
                        return cleanBus;
                    } catch (error) {
                        console.error(`❌ Error processing bus:`, error.message, bus);
                        return null;
                    }
                })
                .filter(bus => bus !== null); // Remove null entries
            
            // Debug: Log processed buses
            console.log('🔍 Processed buses with license numbers:', processedBuses.map(bus => ({
                busNumber: bus.busNumber,
                driverLicenseNumber: bus.driverLicenseNumber
            })));
            
            // Final summary log
            console.log('🎯 FINAL PROCESSED BUSES SUMMARY:');
            processedBuses.forEach((bus, index) => {
                console.log(`🚌 Bus ${index + 1}:`, {
                    id: bus._id?.toString(),
                    busNumber: bus.busNumber,
                    driverName: bus.driverName,
                    driverLicenseNumber: bus.driverLicenseNumber,
                    gpsStatus: bus.gpsStatus,
                    hasValidGps: bus.hasValidGps,
                    currentLocation: bus.currentLocation ? {
                        lat: bus.currentLocation.lat,
                        lng: bus.currentLocation.lng,
                        isGpsActive: bus.currentLocation.isGpsActive
                    } : 'No location data'
                });
            });
            
            console.log(`✅ Successfully processed ${processedBuses.length} buses for frontend`);
            return processedBuses;

        } catch (error) {
            console.error('Error getting active buses:', error);
            throw error;
        }
    }

    /**
     * Get tracking statistics
     * @returns {Object} Statistics
     */
    getTrackingStats() {
        return {
            activeBuses: this.activeDrivers.size,
            activeUsers: this.activeUsers.size,
            totalConnections: this.activeDrivers.size + this.activeUsers.size
        };
    }

    /**
     * Cleanup inactive sessions
     */
    async cleanupInactiveSessions() {
        try {
            const oneHourAgo = new Date(Date.now() - 3600000);

            // Remove old user tracking sessions
            const result = await UserTracking.deleteMany({
                lastSeen: { $lt: oneHourAgo },
                isActive: false
            });

            console.log(`Cleaned up ${result.deletedCount} inactive user sessions`);

        } catch (error) {
            console.error('Error cleaning up inactive sessions:', error);
        }
    }

    /**
     * Start periodic cleanup
     */
    startPeriodicCleanup() {
        // Run cleanup every 30 minutes
        setInterval(() => {
            this.cleanupInactiveSessions();
        }, 30 * 60 * 1000);
    }
}

// module.exports = new TrackingService();
export default new TrackingService();