import mongoose from 'mongoose';
const BusSchema = new mongoose.Schema({
  busNumber: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    uppercase: true
  },
  routeNumber: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    uppercase: true
  },
  driverId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  driverName: {
    type: String,
    required: true,
    trim: true
  },
  driverLicenseNumber: {
    type: String,
    trim: true
  },
  route: {
    name: {
      type: String,
      required: true
    },
    startPoint: {
      name: String,
      coordinates: {
        lat: Number,
        lng: Number
      }
    },
    endPoint: {
      name: String,
      coordinates: {
        lat: Number,
        lng: Number
      }
    },
    waypoints: [{
      name: String,
      coordinates: {
        lat: Number,
        lng: Number
      },
      estimatedTime: Number // in minutes from start
    }]
  },
  currentLocation: {
    lat: {
      type: Number,
      default: null
    },
    lng: {
      type: Number,
      default: null
    },
    lastUpdated: {
      type: Date,
      default: Date.now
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
      default: null
    },
    isGpsActive: {
      type: Boolean,
      default: false
    }
  },
  isActive: {
    type: Boolean,
    default: false
  },
  capacity: {
    type: Number,
    default: 50
  },
  status: {
    type: String,
    enum: ['stopped', 'moving', 'breakdown', 'maintenance'],
    default: 'stopped'
  }
}, {
  timestamps: true
});

// Add compound unique index to prevent duplicate driver assignments
BusSchema.index({ driverId: 1 }, { unique: true });

// Add validation to ensure driverLicenseNumber matches driver if provided
BusSchema.pre('save', async function(next) {
  try {
    // If driverLicenseNumber is provided, validate it matches the driver
    if (this.driverLicenseNumber && this.driverId) {
      const { User } = await import('./usermodel.js');
      const driver = await User.findById(this.driverId);
      
      if (driver && driver.driverLicenseNumber && driver.driverLicenseNumber !== this.driverLicenseNumber) {
        console.log(`⚠️ Warning: Bus license ${this.driverLicenseNumber} doesn't match driver license ${driver.driverLicenseNumber}`);
        // Auto-correct the license number to match the driver
        this.driverLicenseNumber = driver.driverLicenseNumber;
        this.busNumber = driver.driverLicenseNumber; // Also update bus number
        console.log(`✅ Auto-corrected to: ${this.driverLicenseNumber}`);
      }
    }
    
    next();
  } catch (error) {
    console.error('Error in bus pre-save middleware:', error);
    next(error);
  }
});

// Pre-save middleware to populate driver info (disabled for now)
// BusSchema.pre('save', async function(next) {
//   if (this.isModified('driverId') || this.isNew) {
//     try {
//       const { default: User } = await import('./usermodel.js');
//       const driver = await User.findById(this.driverId);
//       
//       if (driver && driver.role === 'driver') {
//         this.driverInfo = {
//           name: driver.fullname,
//           email: driver.email,
//           phone: driver.phoneNumber,
//           licenseNumber: driver.driverLicenseNumber
//         };
//       }
//     } catch (error) {
//       console.error('Error in Bus pre-save middleware:', error);
//     }
//   }
//   next();
// });

// Method to update location
BusSchema.methods.updateLocation = function(locationData) {
  this.currentLocation.lat = locationData.lat;
  this.currentLocation.lng = locationData.lng;
  this.currentLocation.lastUpdated = new Date();
  this.currentLocation.isGpsActive = true; // Mark GPS as active when location is updated
  
  if (locationData.speed !== undefined) {
    this.currentLocation.speed = locationData.speed;
  }
  if (locationData.heading !== undefined) {
    this.currentLocation.heading = locationData.heading;
  }
  if (locationData.accuracy !== undefined) {
    this.currentLocation.accuracy = locationData.accuracy;
  }
  
  return this.save();
};

// Method to check if GPS is active
BusSchema.methods.isGpsActive = function() {
  return this.currentLocation && 
    this.currentLocation.lat !== null && 
    this.currentLocation.lng !== null &&
    this.currentLocation.isGpsActive === true;
};

// Method to get GPS status
BusSchema.methods.getGpsStatus = function() {
  if (!this.currentLocation) return 'no_data';
  if (this.currentLocation.lat === null || this.currentLocation.lng === null) return 'inactive';
  if (this.currentLocation.isGpsActive === true) return 'active';
  return 'unknown';
};

// Method to get driver details (disabled for now)
// BusSchema.methods.getDriverDetails = async function() {
//   try {
//     const { default: User } = await import('./usermodel.js');
//     return await User.findById(this.driverId).select('fullname email phoneNumber driverLicenseNumber profile.isActive');
//   } catch (error) {
//     console.error('Error in getDriverDetails:', error);
//     return null;
//   }
// };

// module.exports = mongoose.model('Bus', BusSchema);
export default mongoose.model('Bus', BusSchema);