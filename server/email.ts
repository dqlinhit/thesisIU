import nodemailer from 'nodemailer';
import { createResetPasswordUrl, logDetectedUrl } from './utils/url';

// Create reusable transporter object using the default SMTP transport
const createTransporter = async () => {
  // Log environment variables for debugging (without exposing sensitive data)
  console.log('Email configuration check:');
  console.log('SMTP_USER exists:', !!process.env.SMTP_USER, 'length:', process.env.SMTP_USER ? process.env.SMTP_USER.length : 0);
  console.log('SMTP_PASS exists:', !!process.env.SMTP_PASS, 'length:', process.env.SMTP_PASS ? process.env.SMTP_PASS.length : 0);
  console.log('SMTP_HOST:', process.env.SMTP_HOST || 'not set');
  console.log('SMTP_PORT:', process.env.SMTP_PORT || 'not set');
  console.log('FROM_EMAIL:', process.env.FROM_EMAIL || 'not set');

  // For development without SMTP credentials, create test account
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS || 
      process.env.SMTP_USER.trim() === '' || process.env.SMTP_PASS.trim() === '') {
    console.log('SMTP credentials not found, using Ethereal test email service');
    try {
      const testAccount = await nodemailer.createTestAccount();
      console.log('Using test email account:', testAccount.user);
      return nodemailer.createTransport({
        host: 'smtp.ethereal.email',
        port: 587,
        secure: false,
        auth: {
          user: testAccount.user,
          pass: testAccount.pass
        }
      });
    } catch (error) {
      console.error('Failed to create test account:', error);
      throw new Error('Email service not configured. Please set SMTP credentials in environment variables.');
    }
  }

  // Use provided SMTP credentials
  console.log('Using configured SMTP credentials');
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT || '587'),
    secure: process.env.SMTP_PORT === '465', // true for 465, false for other ports
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  });

  // Test the connection
  try {
    await transporter.verify();
    console.log('SMTP connection verified successfully');
  } catch (error) {
    console.error('SMTP connection failed:', error);
    throw new Error('SMTP configuration is invalid. Please check your email credentials.');
  }

  return transporter;
};

export async function sendPasswordResetEmail(email: string, resetToken: string, username: string, baseUrl?: string) {
  try {
    const transporter = await createTransporter();
    
    // Get the reset password URL - use provided baseUrl or detect automatically
    const resetUrl = baseUrl ? `${baseUrl}/reset-password?token=${resetToken}` : createResetPasswordUrl(resetToken);
    
    // Log the detected URL for debugging
    console.log(`Reset URL generated: ${resetUrl}`);
    if (!baseUrl) {
      logDetectedUrl();
    }
    
    const mailOptions = {
      from: process.env.FROM_EMAIL || '"Project Management Platform" <noreply@projectmanager.com>',
      to: email,
      subject: 'Password Reset Request',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Password Reset Request</h2>
          <p>Hello ${username},</p>
          <p>You have requested to reset your password for your Project Management Platform account.</p>
          <p>Click the button below to reset your password:</p>
          <div style="text-align: center; margin: 30px 0;">
            <a href="${resetUrl}" style="background-color: #007cba; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; display: inline-block;">Reset Password</a>
          </div>
          <p>Or copy and paste this link into your browser:</p>
          <p style="word-break: break-all; color: #666;">${resetUrl}</p>
          <p><strong>This link will expire in 1 hour.</strong></p>
          <p>If you didn't request this password reset, please ignore this email.</p>
          <hr style="border: 1px solid #eee; margin: 30px 0;">
          <p style="color: #666; font-size: 12px;">
            This is an automated message from Project Management Platform. Please do not reply to this email.
          </p>
        </div>
      `,
      text: `
        Password Reset Request
        
        Hello ${username},
        
        You have requested to reset your password for your Project Management Platform account.
        
        Click this link to reset your password: ${resetUrl}
        
        This link will expire in 1 hour.
        
        If you didn't request this password reset, please ignore this email.
      `
    };
    
    const info = await transporter.sendMail(mailOptions);
    console.log('Password reset email sent:', info.messageId);
    
    // Log preview URL for development (when using Ethereal)
    if (process.env.NODE_ENV !== 'production') {
      console.log('Preview URL:', nodemailer.getTestMessageUrl(info));
    }
    
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('Error sending email:', error);
    return { 
      success: false, 
      error: error instanceof Error ? error.message : 'Unknown error',
      code: error instanceof Error && 'code' in error ? (error as any).code : 'UNKNOWN'
    };
  }
}

export async function sendEmailVerificationEmail(email: string, verificationToken: string, username: string, baseUrl?: string) {
  try {
    const transporter = await createTransporter();
    
    // Get the verification URL - use provided baseUrl or detect automatically
    const verificationUrl = baseUrl ? `${baseUrl}/verify-email?token=${verificationToken}` : `${createResetPasswordUrl('').replace('/reset-password', '')}/verify-email?token=${verificationToken}`;
    
    // Log the generated URL for debugging
    console.log(`Verification URL generated: ${verificationUrl}`);
    if (!baseUrl) {
      logDetectedUrl();
    }
    
    const mailOptions = {
      from: process.env.FROM_EMAIL || '"Project Management Platform" <noreply@projectmanager.com>',
      to: email,
      subject: 'Please verify your email address',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Welcome to Project Management Platform!</h2>
          <p>Hello ${username},</p>
          <p>Thank you for registering with Project Management Platform. To get started, please verify your email address.</p>
          <p>Click the button below to verify your email:</p>
          <div style="text-align: center; margin: 30px 0;">
            <a href="${verificationUrl}" style="background-color: #007cba; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; display: inline-block;">Verify Email Address</a>
          </div>
          <p>Or copy and paste this link into your browser:</p>
          <p style="word-break: break-all; color: #666;">${verificationUrl}</p>
          <p><strong>This verification link will expire in 24 hours.</strong></p>
          <p>If you didn't create this account, please ignore this email.</p>
          <hr style="border: 1px solid #eee; margin: 30px 0;">
          <p style="color: #666; font-size: 12px;">
            This is an automated message from Project Management Platform. Please do not reply to this email.
          </p>
        </div>
      `,
      text: `
        Welcome to Project Management Platform!
        
        Hello ${username},
        
        Thank you for registering with Project Management Platform. To get started, please verify your email address.
        
        Click this link to verify your email: ${verificationUrl}
        
        This verification link will expire in 24 hours.
        
        If you didn't create this account, please ignore this email.
      `
    };
    
    const info = await transporter.sendMail(mailOptions);
    console.log('Email verification email sent:', info.messageId);
    
    // Log preview URL for development (when using Ethereal)
    if (process.env.NODE_ENV !== 'production') {
      console.log('Preview URL:', nodemailer.getTestMessageUrl(info));
    }
    
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('Error sending verification email:', error);
    return { 
      success: false, 
      error: error instanceof Error ? error.message : 'Unknown error',
      code: error instanceof Error && 'code' in error ? (error as any).code : 'UNKNOWN'
    };
  }
}

export async function testEmailConnection() {
  try {
    const transporter = await createTransporter();
    await transporter.verify();
    console.log('Email server connection verified');
    return { success: true };
  } catch (error) {
    console.error('Email server connection failed:', error);
    return { 
      success: false, 
      error: error instanceof Error ? error.message : 'Unknown error' 
    };
  }
}