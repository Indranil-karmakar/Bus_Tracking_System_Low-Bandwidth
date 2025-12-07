import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from '../models/usermodel.js';

// -------------------- REGISTER USER --------------------
export const register = async (req, res) => {
    try {
        const { fullname, email, phoneNumber, password, role, driverLicenseNumber, busRoute } = req.body;

        // Check if user already exists
        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return res.status(400).json({
                message: "User already exists with this email",
                success: false
            });
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 12);

        // Create user object
        const userData = { fullname, email, phoneNumber, password: hashedPassword, role };

        // Add driver-specific fields
        if (role === 'driver') {
            userData.driverLicenseNumber = driverLicenseNumber;
            userData.busRoute = busRoute;
        }

        const user = new User(userData);
        await user.save();

        // Generate JWT token
        const token = jwt.sign(
            { userId: user._id, role: user.role },
            process.env.SECRET_KEY,
            { expiresIn: '7d' }
        );

        // Set cookie
        res.cookie('token', token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
            maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
        });

        res.status(201).json({
            message: "User registered successfully",
            success: true,
            user: {
                id: user._id,
                fullname: user.fullname,
                email: user.email,
                role: user.role,
                phoneNumber: user.phoneNumber,
                driverLicenseNumber: user.driverLicenseNumber,
                busRoute: user.busRoute
            }
        });

    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({ message: "Internal server error", success: false });
    }
};

// -------------------- REGISTER ADMIN --------------------
export const registerAdmin = async (req, res) => {
    try {
        const { fullname, email, password, phoneNumber } = req.body;
        if (!fullname || !email || !password) {
            return res.status(400).json({ success: false, message: 'Missing required fields' });
        }
        
        // Check if user already exists with this email
        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return res.status(400).json({
                message: "User already exists with this email",
                success: false
            });
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 12);

        // Create admin user (multiple admins allowed)
        const adminUser = new User({
            fullname,
            email,
            password: hashedPassword,
            phoneNumber: phoneNumber || "0000000000", // Default phone number if not provided
            role: 'admin'
        });

        await adminUser.save();

        const token = jwt.sign(
            { userId: adminUser._id, role: 'admin' },
            process.env.SECRET_KEY,
            { expiresIn: '7d' }
        );

        res.status(201).json({
            success: true,
            message: 'Admin registered successfully',
            user: {
                id: adminUser._id,
                fullname: adminUser.fullname,
                email: adminUser.email,
                role: adminUser.role
            },
            token
        });

    } catch (error) {
        console.error('Admin registration error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

// -------------------- LOGIN USER --------------------
export const login = async (req, res) => {
    try {
        const { email, password } = req.body;

        const user = await User.findOne({ email });
        if (!user) return res.status(401).json({ message: "Invalid email or password", success: false });

        const isPasswordValid = await bcrypt.compare(password, user.password);
        if (!isPasswordValid) return res.status(401).json({ message: "Invalid email or password", success: false });

        if (user.profile?.isActive === false) {
            return res.status(401).json({ message: "Account is deactivated", success: false });
        }

        const token = jwt.sign({ userId: user._id, role: user.role }, process.env.SECRET_KEY, { expiresIn: '7d' });

        const isProduction = process.env.NODE_ENV === 'production';

        res.cookie('token', token, {
            httpOnly: true,
            secure: isProduction,
            sameSite: isProduction ? 'none' : 'lax', // allow cross-origin cookies in dev
            maxAge: 7 * 24 * 60 * 60 * 1000
        });

        res.status(200).json({
            message: "Login successful",
            success: true,
            user: {
                id: user._id,
                fullname: user.fullname,
                email: user.email,
                role: user.role,
                phoneNumber: user.phoneNumber,
                driverLicenseNumber: user.driverLicenseNumber,
                busRoute: user.busRoute
            }
        });

    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ message: "Internal server error", success: false });
    }
};

// -------------------- LOGOUT USER --------------------
export const logout = async (req, res) => {
    try {
        res.clearCookie('token');
        res.status(200).json({ message: "Logout successful", success: true });
    } catch (error) {
        console.error('Logout error:', error);
        res.status(500).json({ message: "Internal server error", success: false });
    }
};

// -------------------- GET PROFILE --------------------
export const getProfile = async (req, res) => {
    try {
        const user = await User.findById(req.id).select('-password');
        if (!user) return res.status(404).json({ message: "User not found", success: false });

        res.status(200).json({ message: "Profile retrieved successfully", success: true, user });
    } catch (error) {
        console.error('Get profile error:', error);
        res.status(500).json({ message: "Internal server error", success: false });
    }
};

// -------------------- UPDATE PROFILE --------------------
export const updateProfile = async (req, res) => {
    try {
        const { fullname, phoneNumber, driverLicenseNumber, busRoute } = req.body;
        const user = await User.findById(req.id);
        if (!user) return res.status(404).json({ message: "User not found", success: false });

        if (fullname) user.fullname = fullname;
        if (phoneNumber) user.phoneNumber = phoneNumber;

        if (user.role === 'driver') {
            if (driverLicenseNumber) user.driverLicenseNumber = driverLicenseNumber;
            if (busRoute) user.busRoute = busRoute;
        }

        await user.save();

        res.status(200).json({
            message: "Profile updated successfully",
            success: true,
            user: {
                id: user._id,
                fullname: user.fullname,
                email: user.email,
                role: user.role,
                phoneNumber: user.phoneNumber,
                driverLicenseNumber: user.driverLicenseNumber,
                busRoute: user.busRoute
            }
        });

    } catch (error) {
        console.error('Update profile error:', error);
        res.status(500).json({ message: "Internal server error", success: false });
    }
};
