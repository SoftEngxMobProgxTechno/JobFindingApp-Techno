# inJob – Job Finding Application

## 1. Project Description

inJob is a mobile job-finding application developed using React Native and Expo. It connects job seekers with employers and provides a platform for finding and managing employment opportunities.

The application includes employer verification, job posting, job applications, application status tracking, notifications, and administrative management.

### User Roles
- **Job Seeker** – Can browse job listings, search for opportunities, bookmark jobs, submit applications, and track application statuses.
- **Employer** – Can manage job listings, view applicants, and update application statuses.
- **Admin** – Manages user accounts and oversees the platform's operations. The Admin is responsible for creating Employer and Job Seeker accounts.

## 2. Technologies Used

- React Native
- Expo
- JavaScript
- Expo Router
- Supabase
- Supabase Authentication
- Supabase PostgreSQL Database
- Supabase Storage
- Expo Notifications

## 3. System Requirements

Before installing and running the application, make sure the following are installed:

- Node.js (Version 24 recommended)
- npm (Node Package Manager)
- Visual Studio Code
- Android Studio or an Android device
- Git (optional, for cloning the repository)

## 4. Installation Guide

### Step 1: Get the Project

Clone the repository using Git:

    git clone https://github.com/iiThN/JobFindingApp-Techno.git

Navigate to the project directory:

    cd JobFindingApp-Techno

Alternatively, extract the provided project ZIP file and open the extracted folder in Visual Studio Code.

### Step 2: Install Dependencies

Open the VS Code terminal and execute:

    npm install

Wait until all required packages have been installed.

### Step 3: Configure Environment Variables

Create a `.env` file in the root directory of the project.

Add the following environment variables:

    EXPO_PUBLIC_SUPABASE_URL=YOUR_SUPABASE_PROJECT_URL
    EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY

Replace the placeholder values with the actual Supabase project credentials.

**Important:** The application requires a properly configured Supabase project to access authentication, database, and storage services.

## 5. Running the Application

After completing the installation and configuration steps, execute:

    npx expo start

This starts the Expo development server.

### Running on Android

There are two ways to run the application:

**Option 1: Android Emulator**

1. Open Android Studio.
2. Start an Android Virtual Device (AVD).
3. Run the Expo development server.
4. Press `a` in the terminal to launch the application on the Android emulator.

**Option 2: Android APK**

If a pre-built APK is provided:

1. Transfer the APK file to an Android device.
2. Open the APK file.
3. Allow installation from the requested source if prompted.
4. Install and launch inJob.

Note: A development build or standalone APK is recommended for testing features that require native Android functionality.

## 6. Test Account

The following account is provided for testing the administrative functionalities of the application.

### Admin Account
- Email: capuras.anthony2003@gmail.com   
- Password: admin_01
- Role: Admin

**Important:** The Admin is responsible for creating Employer and Job Seeker accounts. Users should obtain their login credentials from the administrator.

## 7. Main Application Features

### Job Seeker
- Profile management
- Browse and search job opportunities
- Bookmark job listings
- Submit job applications
- Upload application attachments and resumes
- Track application progress
- Receive application notifications

### Employer
- Submit business verification documents
- Create, edit, and manage job listings
- View submitted applications
- Review applicant information and attachments
- Update application statuses
- Receive follow-up reminders

### Admin
- Create Employer and Job Seeker accounts
- Manage user accounts
- Monitor platform activities
- Access administrative functionalities

## 8. Database and Backend

The application uses Supabase as its backend service.

Supabase provides:
- User authentication
- PostgreSQL database
- File storage
- Row Level Security (RLS)
- Backend services and database operations

The application requires an active and properly configured Supabase project to function correctly.

## 9. Important Notes

- Internet access is required to use the application's backend services.
- Make sure the Supabase environment variables are correctly configured.
- Some notification features require the appropriate Expo notification configuration.
- Employer job posting requires employer verification.
- Access to application features depends on the user's assigned role.
- Never upload the `.env` file or expose private credentials in a public repository.

## 10. Project Information

**Project Name:** inJob – Job Finding Application

**Project Title:** Securing The First Step To Employment

**Platform:** Android Mobile Application

**Development Framework:** React Native with Expo

**Backend:** Supabase

**Repository:** https://github.com/iiThN/JobFindingApp-Techno

**Development Environment:** Visual Studio Code

---

End of README
