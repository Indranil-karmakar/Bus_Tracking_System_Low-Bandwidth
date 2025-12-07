import mongoose from 'mongoose';
const UserTrackingSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    socketId: {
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
    watchingBus: {
        busId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Bus'
        },
        busNumber: String
    },
    isActive: {
        type: Boolean,
        default: true
    },
    lastSeen: {
        type: Date,
        default: Date.now
    }
}, {
    timestamps: true
});

// Index for efficient queries
UserTrackingSchema.index({ userId: 1 });
UserTrackingSchema.index({ socketId: 1 });
UserTrackingSchema.index({ 'watchingBus.busId': 1 });
UserTrackingSchema.index({ lastSeen: 1 });

// TTL index to automatically clean up inactive user sessions after 1 hour
UserTrackingSchema.index({ lastSeen: 1 }, { expireAfterSeconds: 3600 });

export default mongoose.model('UserTracking', UserTrackingSchema);