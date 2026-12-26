// Import Bootstrap CSS
import 'bootswatch/dist/cerulean/bootstrap.min.css';

// Import custom styles
import '../css/style.css';
import '../css/phone.css';

// Import Bootstrap JavaScript. Use the same entry point everywhere: a second copy
// handles every click again, so open sections would reopen as soon as they close.
import 'bootstrap';

// Import Font Awesome
import '@fortawesome/fontawesome-free/js/all.min.js';

// Initialize the application session.
import './session/index.js';
