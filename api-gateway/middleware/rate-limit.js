function rateLimit({ maximum, windowMs, now = Date.now }) {
  let windowEnds = 0;
  const counts = new Map();

  return (req, res, next) => {
    const currentTime = now();
    if (currentTime >= windowEnds) {
      counts.clear();
      windowEnds = currentTime + windowMs;
    }

    const key = req.user?.sub || req.ip;
    const hits = counts.get(key) || 0;
    if (hits >= maximum || (!counts.has(key) && counts.size >= 10000)) {
      res.setHeader(
        "Retry-After",
        Math.ceil((windowEnds - currentTime) / 1000),
      );
      return res
        .status(429)
        .json({ error: "Too many requests. Try again shortly." });
    }

    counts.set(key, hits + 1);
    return next();
  };
}

module.exports = rateLimit;
