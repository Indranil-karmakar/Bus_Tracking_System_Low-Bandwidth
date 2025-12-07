import express from 'express';
import { 
    register, 
    registerAdmin, 
    login, 
    logout, 
    getProfile, 
    updateProfile 
} from '../controllers/user.js';
import isAuthenticated from '../middleware/isAuthenticated.js';

const router = express.Router();

// -------------------- PUBLIC ROUTES --------------------

// Register normal user
router.post('/register', register);

// Register admin (optional: can restrict via controller)
router.post('/register-admin', registerAdmin);

// Login user/admin
router.post('/login', login);

// -------------------- PROTECTED ROUTES --------------------
// Logout should be idempotent; allow without auth to avoid 401
router.post('/logout', logout);

// Get current user profile
router.get('/profile', isAuthenticated, getProfile);

// Update profile
router.put('/profile', isAuthenticated, updateProfile);

export default router;
