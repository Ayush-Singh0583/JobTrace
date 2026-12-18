// Students placed at or above this package (in LPA) cannot sit later drives at our college.
const PLACEMENT_CAP_LPA = 8;

// The stages a drive moves through, in order. "rejected" is the dead end.
const STAGES = ['interested', 'applied', 'test', 'interview', 'offer', 'rejected'];

module.exports = { PLACEMENT_CAP_LPA, STAGES };
