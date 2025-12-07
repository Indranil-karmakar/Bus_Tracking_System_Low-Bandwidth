import dotenv from "dotenv";
dotenv.config();
import axios from "axios";

class RouteService {
    constructor() {
        this.baseURL = 'https://api.openrouteservice.org';
        this.apiKey = process.env.OPENROUTE_API_KEY;

        if (!this.apiKey) {
            console.warn('⚠️  OpenRouteService API key not found. Route features will be limited.');
        }
    }

    /**
     * Get directions between two points
     * @param {Object} start - {lat, lng}
     * @param {Object} end - {lat, lng}
     * @param {string} profile - driving-car, foot-walking, cycling-regular
     * @returns {Promise<Object>} Route data with coordinates, distance, duration
     */
    async getDirections(start, end, profile = 'driving-car') {
        try {
            if (!this.apiKey) {
                console.log('⚠️ No API key, using fallback estimation');
                // Fallback: return straight line estimation
                return this.getStraightLineEstimate(start, end);
            }

            console.log(`🗺️ Requesting route from (${start.lat}, ${start.lng}) to (${end.lat}, ${end.lng})`);

            const response = await axios.post(
                `${this.baseURL}/v2/directions/${profile}`,
                {
                    coordinates: [
                        [start.lng, start.lat],
                        [end.lng, end.lat]
                    ],
                    format: 'geojson',
                    instructions: true,
                    elevation: false
                },
                {
                    headers: {
                        'Authorization': this.apiKey,
                        'Content-Type': 'application/json'
                    },
                    timeout: 8000 // Reduced timeout to 8 seconds
                }
            );

            if (!response.data || !response.data.features || response.data.features.length === 0) {
                console.warn('⚠️ Empty route response from API');
                return this.getStraightLineEstimate(start, end);
            }

            const route = response.data.features[0];
            const properties = route.properties;

            if (!properties || !properties.summary) {
                console.warn('⚠️ Invalid route properties from API');
                return this.getStraightLineEstimate(start, end);
            }

            console.log(`✅ Route calculated: ${(properties.summary.distance / 1000).toFixed(1)}km, ${Math.round(properties.summary.duration / 60)}min`);

            return {
                success: true,
                coordinates: route.geometry.coordinates.map(coord => ({
                    lat: coord[1],
                    lng: coord[0]
                })),
                distance: properties.summary.distance, // meters
                duration: properties.summary.duration, // seconds
                instructions: properties.segments[0]?.steps || [],
                fallback: false
            };

        } catch (error) {
            if (error.code === 'ECONNABORTED') {
                console.error('⏰ OpenRouteService timeout after 8 seconds');
            } else {
                console.error('❌ OpenRouteService error:', error.message);
            }

            // Fallback to straight line estimation
            return this.getStraightLineEstimate(start, end);
        }
    }

    /**
     * Calculate ETA with graceful fallback
     * @param {Object} from - {lat, lng}
     * @param {Object} to - {lat, lng}
     * @param {number} currentSpeed - km/h
     * @returns {Promise<Object>} ETA information
     */
    async calculateETA(from, to, currentSpeed = 30) {
        try {
            console.log(`🚀 Calculating ETA from (${from.lat}, ${from.lng}) to (${to.lat}, ${to.lng}) at ${currentSpeed} km/h`);
            
            const route = await this.getDirections(from, to);

            if (!route.success) {
                console.warn('⚠️ Route calculation failed, using fallback');
                return this.getStraightLineETA(from, to, currentSpeed);
            }

            let estimatedDuration = route.duration; // seconds

            // If fallback mode → use straight-line Haversine with speed
            if (route.fallback) {
                const distanceKm = route.distance / 1000;
                estimatedDuration = (distanceKm / currentSpeed) * 3600; // seconds
                console.log(`🔄 Using fallback calculation: ${distanceKm.toFixed(1)}km at ${currentSpeed}km/h = ${Math.round(estimatedDuration/60)}min`);
            } else if (currentSpeed > 0 && currentSpeed < 120) {
                // Adjust if speed provided in real mode
                const distanceKm = route.distance / 1000;
                const speedBasedDuration = (distanceKm / currentSpeed) * 3600;
                estimatedDuration = (estimatedDuration + speedBasedDuration) / 2;
                console.log(`⚡ Adjusted for speed: API=${Math.round(route.duration/60)}min, Speed=${Math.round(speedBasedDuration/60)}min, Final=${Math.round(estimatedDuration/60)}min`);
            }

            // Add buffer for stops and traffic (15% extra)
            estimatedDuration *= 1.15;

            const now = new Date();
            const etaTime = new Date(now.getTime() + (estimatedDuration * 1000));

            const result = {
                success: true,
                eta: etaTime,
                etaMinutes: Math.ceil(estimatedDuration / 60),
                etaSeconds: Math.ceil(estimatedDuration),
                distance: route.distance,
                coordinates: route.coordinates,
                fallback: route.fallback || false
            };

            console.log(`✅ ETA calculated: ${result.etaMinutes} minutes, ${(route.distance/1000).toFixed(1)}km, fallback=${result.fallback}`);
            return result;

        } catch (error) {
            console.error('❌ ETA calculation error:', error.message);

            // Last resort: straight-line ETA
            console.log('🔄 Using last resort straight-line ETA');
            return this.getStraightLineETA(from, to, currentSpeed);
        }
    }

    /**
     * Straight-line ETA fallback method
     */
    getStraightLineETA(from, to, avgSpeedKmh = 30) {
        const km = this.calculateDistance(from, to);
        const secs = (km / avgSpeedKmh) * 3600;

        return {
            success: true,
            eta: new Date(Date.now() + secs * 1000),
            etaMinutes: Math.round(secs / 60),
            etaSeconds: Math.round(secs),
            distance: Math.round(km * 1000),
            coordinates: [from, to],
            fallback: true
        };
    }

    /**
     * Fallback method for basic distance and time estimation
     */
    getStraightLineEstimate(start, end) {
        const distance = this.calculateDistance(start, end);
        const averageSpeed = 30; // km/h
        const duration = (distance / averageSpeed) * 3600; // seconds

        return {
            success: true,
            coordinates: [start, end],
            distance: distance * 1000, // meters
            duration: duration,
            instructions: [],
            fallback: true
        };
    }

    /**
     * Haversine formula to calculate distance in kilometers
     */
    calculateDistance(point1, point2) {
        const R = 6371; // Earth's radius in km
        const dLat = this.toRadians(point2.lat - point1.lat);
        const dLng = this.toRadians(point2.lng - point1.lng);

        const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(this.toRadians(point1.lat)) * Math.cos(this.toRadians(point2.lat)) *
            Math.sin(dLng / 2) * Math.sin(dLng / 2);

        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return R * c;
    }

    toRadians(degrees) {
        return degrees * (Math.PI / 180);
    }

    /**
     * Find nearest point on route
     */
    findNearestPointOnRoute(currentLocation, routeCoordinates) {
        let nearestPoint = null;
        let minDistance = Infinity;
        let nearestIndex = 0;

        for (let i = 0; i < routeCoordinates.length; i++) {
            const distance = this.calculateDistance(currentLocation, routeCoordinates[i]);
            if (distance < minDistance) {
                minDistance = distance;
                nearestPoint = routeCoordinates[i];
                nearestIndex = i;
            }
        }

        // Remaining distance along route
        let remainingDistance = 0;
        for (let i = nearestIndex; i < routeCoordinates.length - 1; i++) {
            remainingDistance += this.calculateDistance(routeCoordinates[i], routeCoordinates[i + 1]);
        }

        return {
            nearestPoint,
            nearestIndex,
            distanceToRoute: minDistance,
            remainingDistance
        };
    }
}

export default new RouteService();
