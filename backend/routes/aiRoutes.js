const express = require("express");
const protect = require("../middleware/authMiddleware");
const { analyzeProject } = require("../controllers/aiController");

const router = express.Router();

router.post("/analyze-project", protect, analyzeProject);

module.exports = router;
