// Settings for features that need outside setup.
// Leave a value empty and the matching feature shows "not checked, needs setup"
// instead of a made-up result.
window.DFE_CONFIG = {
    // Address of your own small server that calls the Have I Been Pwned
    // "breachedaccount" API with your key and returns its JSON answer.
    // Example: 'https://your-worker.example.workers.dev/breaches'
    // The page calls it as: <endpoint>?email=<address>
    // Never put the API key itself in this file, because anyone can read it.
    breachCheckEndpoint: ''
};
