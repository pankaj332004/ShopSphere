const { errorResponse } = require("../utils/apiResponse");

function authorizeRoles(...roles) {
    return (req, res, next) => {
        if (!req.user || !roles.includes(req.user.role)) {
            return errorResponse(
                res,
                403,
                "Access denied. Insufficient permissions."
            );
        }

        next();
    };
}

function adminOnly(req, res, next) {
    if (!req.user || req.user.role !== "admin") {
        return errorResponse(
            res,
            403,
            "Access denied. Admin only."
        );
    }

    next();
}

module.exports = { adminOnly, authorizeRoles };