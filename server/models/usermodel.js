
import mongoose from "mongoose";
const userSchema = new mongoose.Schema({
    fullname: {
        type: String,
        required: true
    },
    email: {
        type: String,
        required: true,
        unique: true
    },
    phoneNumber: {
        type: String,
        required: function() {
            return this.role !== 'admin'; // Phone number not required for admin role
        }
    },
    password:{
        type:String,
        required:true,
    },
    role:{
        type:String,
        enum:['user','driver', 'admin'],
        required:true
    },
    // For drivers only
    driverLicenseNumber: {
        type: String,
        required: function() {
            return this.role === 'driver';
        }
    },
    // For drivers only
    busRoute: {
        type: String,
        required: function() {
            return this.role === 'driver';
        }
    },
    profile:{
        profilePhoto:{
            type:String,
            default:""
        },
        isActive: {
            type: Boolean,
            default: true
        }
    }
},{timestamps:true});

// Index for faster queries (email index is already created by unique: true)
userSchema.index({ role: 1 });
userSchema.index({ 'profile.isActive': 1 });

// Virtual to get driver's buses
userSchema.virtual('assignedBuses', {
    ref: 'Bus',
    localField: '_id',
    foreignField: 'driverId'
});

// Method to check if user is active driver
userSchema.methods.isActiveDriver = function() {
    return this.role === 'driver' && this.profile.isActive;
};

// Method to get driver info for bus assignment
userSchema.methods.getDriverInfo = function() {
    if (this.role !== 'driver') return null;
    
    return {
        driverId: this._id,
        driverName: this.fullname,
        email: this.email,
        phoneNumber: this.phoneNumber,
        licenseNumber: this.driverLicenseNumber,
        preferredRoute: this.busRoute,
        isActive: this.profile.isActive
    };
};

export const User = mongoose.model('User', userSchema);