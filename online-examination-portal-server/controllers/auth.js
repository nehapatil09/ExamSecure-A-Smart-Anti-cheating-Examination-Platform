const Student = require('../models/Student');
const Examiner = require('../models/Examiner');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const { StatusCodes } = require('http-status-codes');
const { UnauthenticatedError, BadRequestError } = require('../errors');

// ----------------- REGISTER -----------------
const register = async (req, res) => {
  const { name, email, password, userType } = req.body;

  if (!name || !email || !password || !userType) {
    throw new BadRequestError("Please provide all required fields");
  }

  let user;
  try {
    if (userType === 'student') {
      user = await Student.create({ name, email, password, userType });
    } else if (userType === 'examiner') {
      user = await Examiner.create({ name, email, password, userType });
    } else {
      throw new BadRequestError("Invalid userType");
    }

    // Create JWT for email verification
    const token = user.createJWT();

    // Send verification email
    await user.sendVerificationEmail(token);

    res.status(StatusCodes.ACCEPTED).json({
      user: { userID: user._id, name: user.name, email: user.email },
      msg: "✅ Registration successful. Please verify your email."
    });
  } catch (error) {
    res.status(StatusCodes.BAD_REQUEST).json({ msg: error.message });
  }
};

// ----------------- ACTIVATE ACCOUNT -----------------
const activate = async (req, res) => {
  const { clientToken, userType } = req.body;

  if (!clientToken || !userType) {
    throw new BadRequestError("Missing activation token or userType");
  }

  let user;
  try {
    const payload = jwt.verify(clientToken, process.env.JWT_SECRET);

    if (userType === 'student') {
      user = await Student.findOneAndUpdate(
        { email: payload.email, isActivated: false },
        { isActivated: true },
        { new: true }
      );
    } else if (userType === 'examiner') {
      user = await Examiner.findOneAndUpdate(
        { email: payload.email, isActivated: false },
        { isActivated: true },
        { new: true }
      );
    }

    if (!user) {
      return res.status(StatusCodes.BAD_REQUEST).json({ msg: "❌ Activation failed or already activated" });
    }

    res.status(StatusCodes.OK).json({
      msg: "✅ Account activated successfully",
      user: { userID: user._id, name: user.name, email: user.email, userType: user.userType }
    });
  } catch (error) {
    res.status(StatusCodes.BAD_REQUEST).json({
      msg: "❌ Activation failed. The link may be invalid or expired."
    });
  }
};

// ----------------- LOGIN -----------------
const login = async (req, res) => {
  const { email, password, userType } = req.body;

  if (!email || !password || !userType) {
    throw new BadRequestError("Please provide email, password, and userType");
  }

  let user;
  if (userType === 'student') {
    user = await Student.findOne({ email });
  } else if (userType === 'examiner') {
    user = await Examiner.findOne({ email });
  }

  if (!user) throw new UnauthenticatedError("Invalid credentials");

  if (!user.isActivated) {
    const token = user.createJWT();
    await user.sendVerificationEmail(token);
    return res.status(StatusCodes.UNAUTHORIZED).json({
      msg: `Please verify your email. A new verification link was sent to ${user.email}`
    });
  }

  const isMatch = await user.matchPasswords(password);
  if (!isMatch) throw new UnauthenticatedError("Invalid credentials");

  const token = jwt.sign(
    { userID: user._id, email: user.email, userType: user.userType },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_LIFETIME }
  );

  res.status(StatusCodes.OK).json({
    user: { userID: user._id, name: user.name, email: user.email, userType: user.userType },
    token
  });
};

// ----------------- FORGOT PASSWORD -----------------
const forgotPassword = async (req, res) => {
  const { email, userType } = req.body;

  if (!email || !userType) throw new BadRequestError("Missing email or userType");

  let user;
  if (userType === 'student') user = await Student.findOne({ email });
  else if (userType === 'examiner') user = await Examiner.findOne({ email });

  if (!user) throw new UnauthenticatedError("Email not registered");

  const token = user.createJWT();
  await user.sendResetPasswordEmail(token);

  res.status(StatusCodes.OK).json({ msg: `Reset password link sent to ${user.email}` });
};

// ----------------- CHANGE PASSWORD -----------------
const changePassword = async (req, res) => {
  const { newPassword, clientToken, userType } = req.body;

  if (!newPassword || !clientToken || !userType)
    throw new BadRequestError("Missing required fields");

  let user;
  try {
    const payload = jwt.verify(clientToken, process.env.JWT_SECRET);

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    if (userType === 'student') {
      user = await Student.findOneAndUpdate(
        { email: payload.email },
        { password: hashedPassword },
        { new: true }
      );
    } else if (userType === 'examiner') {
      user = await Examiner.findOneAndUpdate(
        { email: payload.email },
        { password: hashedPassword },
        { new: true }
      );
    }

    if (!user) throw new UnauthenticatedError("User not found");

    const token = jwt.sign(
      { userID: user._id, email: user.email, userType: user.userType },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_LIFETIME }
    );

    res.status(StatusCodes.OK).json({
      user: { userID: user._id, name: user.name, email: user.email, userType: user.userType },
      token,
      msg: "✅ Password changed successfully"
    });
  } catch (error) {
    res.status(StatusCodes.UNAUTHORIZED).json({ msg: "❌ Not authorized" });
  }
};

module.exports = {
  register,
  activate,
  login,
  forgotPassword,
  changePassword
};
