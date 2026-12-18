const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const morgan = require('morgan');
const { rateLimit } = require('express-rate-limit');

const env = require('./config/env');
const routes = require('./routes');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');

const app = express();

// Behind Render/Railway/NGINX the client IP comes from X-Forwarded-For.
if (env.isProduction) app.set('trust proxy', 1);

app.use(helmet());
app.use(
  cors({
    origin(origin, cb) {
      // Allow same-origin / server-to-server requests (no Origin header) and the allow-list.
      if (!origin || env.CLIENT_URLS.includes(origin)) return cb(null, true);
      return cb(null, false);
    },
    credentials: true,
  })
);
app.use(
  '/api',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 1000,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: () => env.NODE_ENV === 'test',
  })
);
app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
if (!env.isProduction && env.NODE_ENV !== 'test') app.use(morgan('dev'));

// Development without Cloudinary: serve the images saved in backend/uploads.
if (env.localUploads) {
  app.use(
    '/api/uploads',
    helmet.crossOriginResourcePolicy({ policy: 'cross-origin' }),
    express.static(env.UPLOAD_DIR, { index: false, dotfiles: 'deny', fallthrough: false, maxAge: '7d', immutable: true })
  );
}

app.use('/api', routes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
