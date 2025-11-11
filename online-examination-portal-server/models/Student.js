const mongoose = require('mongoose');
const nodemailer = require('nodemailer');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const StudentSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Please provide a name'],
    trim: true,
    maxLength: [20, 'Name cannot be more than 20 characters'],
    minlength: [3, 'Name cannot be less than 3 characters'],
  },
  email: {
    type: String,
    match: [
      /^(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/,
      'Please provide a valid email',
    ],
    unique: true,
  },
  password: {
    type: String,
    required: [true, 'Please provide a password'],
    minlength: [6, 'Password cannot be less than 6 characters'],
  },
  isActivated: {
    type: Boolean,
    default: false,
  },
  userType: {
    type: String,
    enum: ['student', 'Examiner'],
    default: 'student',
  },
  exams: [
    {
      examID: { type: mongoose.Types.ObjectId },
      isCompleted: { type: Boolean, default: false },
      default: [],
    },
  ],
});

// 🔐 Hash password before saving
StudentSchema.pre('save', async function (next) {
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// 🔑 Create JWT token (20 minutes validity)
StudentSchema.methods.createJWT = function () {
  return jwt.sign(
    { userID: this._id, email: this.email },
    process.env.JWT_SECRET,
    { expiresIn: '20m' }
  );
};

// 🔍 Compare entered password with hashed password
StudentSchema.methods.matchPasswords = async function (clientPassword) {
  return await bcrypt.compare(clientPassword, this.password);
};

// 📧 Send reset password email (using Gmail)
StudentSchema.methods.sendResetPasswordEmail = async function (token) {
  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.SERVER_EMAIL,
      pass: process.env.SERVER_PASS,
    },
  });

  const mailOptions = {
    from: process.env.SERVER_EMAIL,
    to: this.email,
    subject: 'Reset your password',
    html: `
      <p>Click on the link below to reset your password:</p>
      <a href='http://localhost:3000/reset-password/${token}'>Reset Password</a>
      <br/><br/>
      <p>Thank you.</p>
      <p>Team OEP</p>
    `,
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log('✅ Reset email sent:', info.response);
  } catch (error) {
    console.error('❌ Error sending reset email:', error);
  }
};

// 📩 Send verification email (using Gmail)
StudentSchema.methods.sendVerificationEmail = async function (token) {
  const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 587,
    secure: false, // use TLS
    auth: {
      user: process.env.SERVER_EMAIL,
      pass: process.env.SERVER_PASS,
    },
  });

  // Optional: verify SMTP connection
  transporter.verify((error, success) => {
    if (error) {
      console.error('❌ SMTP connection failed:', error);
    } else {
      console.log('✅ SMTP server ready');
    }
  });

  const mailOptions = {
    from: process.env.SERVER_EMAIL,
    to: this.email,
    subject: 'Welcome, Please Verify Your Email',
    html: `
      <p>Click on the link below to verify your email address and activate your account.</p>
      <a href='http://localhost:3000/activate/${this.userType}/${token}'>Activate Account</a>
      <br/><br/>
      <p>Thank you.</p>
      <p>Team OEP</p>
    `,
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log('✅ Verification email sent:', info.response);
  } catch (error) {
    console.error('❌ Error sending verification email:', error);
  }
};

module.exports = mongoose.model('Student', StudentSchema);
