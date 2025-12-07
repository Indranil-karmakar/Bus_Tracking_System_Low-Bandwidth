import mongoose from 'mongoose';
const TrackingSchema = new mongoose.Schema({
    busId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Bus',
        required: true
    },
    busNumber: {
        type: String,
        required: true
    },
    location: {
        lat: {
            type: Number,
            required: true
        },
        lng: {
            type: Number,
            required: true
        }
    },
    speed: {
        type: Number,
        default: 0
    },
    heading: {
        type: Number,
        default: 0
    },
    accuracy: {
        type: Number,
        default: 10
    },
    timestamp: {
        type: Date,
        default: Date.now
    },
    address: {
        type: String,
        default: ''
    }
}, {
    timestamps: true
});

// Index for efficient queries
TrackingSchema.index({ busId: 1, timestamp: -1 });
TrackingSchema.index({ busNumber: 1, timestamp: -1 });

// TTL index to automatically delete old tracking data after 7 days
TrackingSchema.index({ timestamp: 1 }, { expireAfterSeconds: 604800 });


export default mongoose.model('Tracking', TrackingSchema);