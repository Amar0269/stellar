const jwt = require('jsonwebtoken');

/**
 * IoT route authentication middleware.
 * Verifies JWT token using the same secret as the main auth system.
 */
const verifyToken = (req, res, next) => {
    const auth = req.headers['authorization'];
    if (!auth) {
        return res.status(403).json({ message: 'Unauthorized, JWT token is required' });
    }
    try {
        const token = auth.startsWith('Bearer ') ? auth.slice(7) : auth;
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decoded;
        next();
    } catch (err) {
        return res.status(403).json({ message: 'Unauthorized, JWT token wrong or expired' });
    }
};

module.exports = verifyToken;
