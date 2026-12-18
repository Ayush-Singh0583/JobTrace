// The stages a drive moves through. Same list as server/src/config/constants.js,
// kept in the same order so the dropdowns match what the API accepts.
export const STAGES = ['interested', 'applied', 'test', 'interview', 'offer', 'rejected'];

// Students placed at or above this package (in LPA) cannot sit later drives.
// Same number as the server's PLACEMENT_CAP_LPA. The server decides isAboveCap for saved
// drives; the client needs the number to check a CTC that is still being typed in the form.
export const PLACEMENT_CAP_LPA = 8;
