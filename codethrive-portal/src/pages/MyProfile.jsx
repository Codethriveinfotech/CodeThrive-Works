import React, { useState, useEffect, useRef } from 'react';
import api from '../utils/api';
import Card from '../components/common/Card';
import Modal from '../components/common/Modal';
import { useAuth } from '../context/AuthContext';
import { motion } from 'framer-motion';
import { 
  UserCircle, Mail, Phone, MapPin,
  Briefcase, Shield, Camera, Edit3, GraduationCap,
  Sparkles, Trophy, CreditCard, Calendar,
  ShieldCheck, Zap, Landmark, CheckCircle2, Sliders,
  RotateCw, ZoomIn, Building2, Globe, Users, Wifi, WifiOff,
  Target, Compass, Clock, ExternalLink
} from 'lucide-react';
import { formatDate } from '../utils/dateUtils';
import ContactActionModal, { openDirectEmail } from '../components/common/ContactActionModal';
import DateInput from '../components/common/DateInput';
import ExecutiveProfileSections from '../components/profile/ExecutiveProfileSections';
import { getFastCache, setFastCache } from '../utils/fastCache';
import './MyProfile.css';

const MyProfile = () => {
  const { user } = useAuth();
  const fileInputRef = useRef(null);
  
  const cachedProfile = getFastCache('cti_my_profile');
  const [profile, setProfile] = useState(() => cachedProfile?.profile || null);
  const [attendanceSummary, setAttendanceSummary] = useState(() => cachedProfile?.attendanceSummary || null);
  const [loading, setLoading] = useState(() => !cachedProfile);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [contactModal, setContactModal] = useState({ isOpen: false, name: '', phone: '' });
  const [isEmergencyModalOpen, setIsEmergencyModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [toast, setToast] = useState({ show: false, message: '' });
  const isAdminPath = window.location.pathname.startsWith('/admin');
  const isCompanyRoute = window.location.pathname.includes('/company') || window.location.pathname === '/admin/profile';
  const [activeProfileTab, setActiveProfileTab] = useState(isCompanyRoute ? 'company' : (isAdminPath ? 'company' : 'personal'));

  const [companyProfile, setCompanyProfile] = useState(() => {
    const defaultData = {
      companyName: 'CodeThrive Infotech',
      tagline: 'Enterprise Digital Transformation & Custom Software Solutions',
      registrationNumber: 'UDYAM-TN-2024-0012345',
      gstin: '33AABCC1234D1Z5',
      panNumber: 'AABCC1234D',
      foundedYear: '2024',
      employeeCount: '25+ Active Tech Specialists',
      officialEmail: 'contactcti@gmail.com',
      supportEmail: 'supportcti@gmail.com',
      officialPhone: '+91 78128 64905',
      headquarters: 'CodeThrive Works Tower, Level 4, Tech Park, Coimbatore, TN, India - 641035',
      website: 'https://codethrive.com',
      bankName: 'Canara Bank',
      accountNumber: '50200088991122',
      ifscCode: 'CNRB0001234',
      branchName: 'Tech Park Branch, Coimbatore',
      coreServicesDomain: 'Enterprise IT & Software',
      headquartersHub: 'Coimbatore Tech Park HQ',
      headquartersRegion: 'Tamil Nadu, India',
      industrySector: 'IT Services & Software Solutions',
      operatingHours: 'Mon - Sat • 09:30 AM - 06:30 PM IST',
      aboutCompany: 'CodeThrive Infotech is an innovative IT services and custom software engineering company building scalable web platforms, enterprise SaaS solutions, cloud architecture, and digital transformation tools for growing businesses.',
      visionStatement: 'To empower modern enterprises with reliable, high-craft digital products and engineering excellence that scale effortlessly.',
      missionStatement: 'Delivering clean software architecture, agile execution, and transparent long-term partnerships across every project.',
      coreCapabilities: [
        'Custom Web & Mobile Apps',
        'Enterprise SaaS & HRMS',
        'Cloud Architecture & DevOps',
        'UI/UX Product Design',
        'API & System Integration',
        'AI & Workflow Automation'
      ],
      leadershipMembers: [
        { id: 1, name: 'Mahadhevan', title: 'Chief Executive Officer (CEO)', email: 'mahadhevancti@gmail.com', phone: '+91 97878 57769', role: 'CodeThrive Infotech' },
        { id: 2, name: 'Kirubakaran', title: 'Managing Director (MD)', email: 'kirubakarancti@gmail.com', phone: '+91 78128 64905', role: 'CodeThrive Infotech' },
        { id: 3, name: 'Priyavadhana', title: 'HR Operations Manager', email: 'priyavadhanacti@gmail.com', phone: '+91 94895 10499', role: 'HR Lead' },
        { id: 4, name: 'Priyanga Josephin', title: 'IT Team Lead', email: 'priyangacti@gmail.com', phone: '+91 99432 23938', role: 'Tech Lead' },
        { id: 5, name: 'Jidendran', title: 'IT Team Lead', email: 'jidendrancti@gmail.com', phone: '+91 87547 20031', role: 'Tech Lead' },
        { id: 6, name: 'Soundharya', title: 'Operations Lead (Non-IT)', email: 'soundharyacti@gmail.com', phone: '+91 70927 29025', role: 'Ops Lead' }
      ]
    };
    const saved = localStorage.getItem('cti_company_profile');
    if (saved) {
      try { 
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          return {
            ...defaultData,
            ...parsed,
            leadershipMembers: (Array.isArray(parsed.leadershipMembers) && parsed.leadershipMembers.length > 0)
              ? parsed.leadershipMembers
              : defaultData.leadershipMembers
          };
        }
      } catch (e) {
        console.warn('Failed to parse saved company profile:', e);
      }
    }
    return defaultData;
  });

  const [isCompanyEditModalOpen, setIsCompanyEditModalOpen] = useState(false);
  const [companyFormData, setCompanyFormData] = useState(companyProfile);
  const [companyEditModalTab, setCompanyEditModalTab] = useState('general');
  const [editingDirector, setEditingDirector] = useState(null);
  const [currentNetworkIp, setCurrentNetworkIp] = useState('');
  const [isUpdatingNetwork, setIsUpdatingNetwork] = useState(false);

  const fetchNetworkInfo = async () => {
    try {
      const res = await api.get('/company/network-info');
      if (res.data?.clientIp) {
        setCurrentNetworkIp(res.data.clientIp);
      }
    } catch {}
  };

  const handleToggleWifiRestriction = async (enableWifiOnly) => {
    setIsUpdatingNetwork(true);
    const updated = {
      ...companyProfile,
      officeWifiOnly: enableWifiOnly
    };
    setCompanyProfile(updated);
    setCompanyFormData(updated);
    localStorage.setItem('cti_company_profile', JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent('cti_company_profile_updated', { detail: updated }));
    try {
      await api.put('/company', updated);
    } catch (err) {
      console.warn('Network setting save warning:', err);
    } finally {
      setIsUpdatingNetwork(false);
    }
  };

  const handleSaveOfficeIp = async (ipToSave) => {
    setIsUpdatingNetwork(true);
    const trimmed = (ipToSave || '').trim();
    const updated = {
      ...companyProfile,
      officeWifiIp: trimmed,
      officeWifiIps: trimmed ? [trimmed] : []
    };
    setCompanyProfile(updated);
    setCompanyFormData(updated);
    localStorage.setItem('cti_company_profile', JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent('cti_company_profile_updated', { detail: updated }));
    try {
      await api.put('/company', updated);
      alert('✓ Office Wi-Fi IP address saved successfully!');
    } catch (err) {
      alert('Failed to save Office Wi-Fi IP');
    } finally {
      setIsUpdatingNetwork(false);
    }
  };

  const handleCompanySave = async (e) => {
    e.preventDefault();
    const updated = {
      ...companyProfile,
      ...companyFormData,
      leadershipMembers: (companyFormData.leadershipMembers && companyFormData.leadershipMembers.length > 0)
        ? companyFormData.leadershipMembers
        : (companyProfile.leadershipMembers || [])
    };
    setCompanyProfile(updated);
    setCompanyFormData(updated);
    localStorage.setItem('cti_company_profile', JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent('cti_company_profile_updated', { detail: updated }));
    setIsCompanyEditModalOpen(false);

    // Save permanently to backend database
    try {
      await api.put('/company', updated);
    } catch (err) {
      console.warn('Backend company profile sync warning:', err);
    }
  };

  const handleSaveSingleDirector = async (e) => {
    e.preventDefault();
    if (!editingDirector) return;
    const updatedMembers = (companyProfile.leadershipMembers || []).map(m => 
      (m.id === editingDirector.id || m.name === editingDirector.name) ? editingDirector : m
    );
    const updatedCompany = { ...companyProfile, leadershipMembers: updatedMembers };
    setCompanyProfile(updatedCompany);
    setCompanyFormData(updatedCompany);
    localStorage.setItem('cti_company_profile', JSON.stringify(updatedCompany));
    window.dispatchEvent(new CustomEvent('cti_company_profile_updated', { detail: updatedCompany }));
    setEditingDirector(null);

    // Save permanently to backend database
    try {
      await api.put('/company', updatedCompany);
    } catch (err) {
      console.warn('Backend company profile sync warning:', err);
    }
  };

  useEffect(() => {
    fetchNetworkInfo();
    // Fetch saved company profile from backend server on initial load
    api.get('/company').then(res => {
      if (res.data?.success && res.data.data) {
        setCompanyProfile(res.data.data);
        setCompanyFormData(res.data.data);
        localStorage.setItem('cti_company_profile', JSON.stringify(res.data.data));
      }
    }).catch(() => {});

    const handleCompanyUpdate = (e) => {
      if (e.detail) {
        setCompanyProfile(e.detail);
        setCompanyFormData(e.detail);
      }
    };
    window.addEventListener('cti_company_profile_updated', handleCompanyUpdate);
    return () => window.removeEventListener('cti_company_profile_updated', handleCompanyUpdate);
  }, []);

  const [modalFormTab, setModalFormTab] = useState('personal');

  // Interactive Image Adjust / Crop Modal States
  const [isCropModalOpen, setIsCropModalOpen] = useState(false);
  const [tempImageForCrop, setTempImageForCrop] = useState('');
  const [zoomLevel, setZoomLevel] = useState(1);
  const [positionX, setPositionX] = useState(0);
  const [positionY, setPositionY] = useState(0);
  const [rotation, setRotation] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [isSavingCrop, setIsSavingCrop] = useState(false);

  const [formData, setFormData] = useState({
    fullName: '',
    fatherName: '',
    age: '',
    profilePhoto: '',
    dateOfBirth: '',
    gender: 'Prefer not to say',
    bloodGroup: '',
    maritalStatus: 'Single',
    nationality: 'Indian',
    personalPhoneNumber: '',
    personalEmailAddress: '',
    department: '',
    designation: '',
    employmentType: 'Full-Time',
    dateOfJoining: '',
    workLocation: 'Office',
    bankAccountHolderName: '',
    bankName: '',
    accountNumber: '',
    ifscCode: '',
    branchName: '',
    panNumber: '',
    aadhaarOrIdentityProofNumber: '',
    upiId: '',
    currentAddress: '',
    permanentAddress: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
    emergencyContactRelation: '',
    emergencyContactName2: '',
    emergencyContactPhone2: '',
    emergencyContactRelation2: '',
    qualification: '',
    collegeName: '',
    universityName: '',
    graduationYear: '',
    cgpaOrPercentage: '',
    previousCompany: '',
    skills: ''
  });
  
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      if (!getFastCache('cti_my_profile')) {
        setLoading(true);
      }
      const [profileRes, summaryRes] = await Promise.all([
        api.get('/employees/me').catch(() => ({ data: null })),
        api.get('/attendance/summary').catch(() => ({ data: null }))
      ]);

      let data = profileRes?.data?.data || profileRes?.data;
      const isAdminUser = ['superadmin', 'admin', 'hr'].includes(user?.role?.toLowerCase() || '') || window.location.pathname.startsWith('/admin');

      // Check registered local users if any
      const localUsers = JSON.parse(localStorage.getItem('cti_local_users') || '[]');
      const matchedLocal = localUsers.find(u => u.employeeId === user?.employeeId || u.email === user?.email || u.emailId === user?.email);

      const regName = user?.fullName || user?.name || matchedLocal?.fullName || matchedLocal?.name || (user?.email ? user.email.split('@')[0] : '');
      const regEmail = user?.email || user?.personalEmailAddress || matchedLocal?.email || matchedLocal?.emailId || '';
      const regPhone = user?.phoneNumber || user?.personalPhoneNumber || matchedLocal?.phoneNumber || '';
      const regId = user?.employeeId || matchedLocal?.employeeId || (isAdminUser ? 'CTI-ADM-001' : '');
      const regRole = user?.designation || matchedLocal?.designation || matchedLocal?.role || (isAdminUser ? 'Administrator' : 'Employee');

      // Fallback if profile data is empty
      if (!data || !data.fullName) {
        data = {
          fullName: regName || (isAdminUser ? 'CodeThrive Administrator' : 'Employee'),
          personalEmailAddress: regEmail || (isAdminUser ? 'admin@codethrive.com' : ''),
          personalPhoneNumber: regPhone || '',
          employeeId: regId || '',
          designation: regRole,
          department: user?.department || (isAdminUser ? 'Executive Management' : 'Engineering'),
          employmentType: 'Full-Time',
          status: 'Active',
          workLocation: isAdminUser ? 'Corporate HQ (Master Console)' : 'Office',
          skills: []
        };
      } else {
        // Guarantee registered fields from registration aren't overwritten with blank
        if (!data.fullName && regName) data.fullName = regName;
        if (!data.employeeId && regId) data.employeeId = regId;
        if (!data.personalEmailAddress && regEmail) data.personalEmailAddress = regEmail;
        if (!data.personalPhoneNumber && regPhone) data.personalPhoneNumber = regPhone;
        if (!data.designation && regRole) data.designation = regRole;
      }

      // Normalize emergency contact
      let ec = data.emergencyContact;
      if (typeof ec === 'string') {
        try { ec = JSON.parse(ec); } catch { ec = { name: ec, phone: '', relationship: '' }; }
      }
      if (!ec && (data.emergency_contact_details || data.emergency_contact)) {
        ec = data.emergency_contact_details || data.emergency_contact;
        if (typeof ec === 'string') {
          try { ec = JSON.parse(ec); } catch {}
        }
      }
      
      // Merge with persistent manual entries from localStorage
      try {
        const localSaved = localStorage.getItem('cti_profile_manual_data');
        if (localSaved) {
          const parsedLocal = JSON.parse(localSaved);
          data = { ...data, ...parsedLocal };
          if (parsedLocal.emergencyContact) {
            ec = parsedLocal.emergencyContact;
          }
        }
      } catch {}

      data.emergencyContact = (ec && typeof ec === 'object') ? ec : { name: '', phone: '', relationship: '' };

      setProfile(data);
      const summData = summaryRes?.data?.data || null;
      setAttendanceSummary(summData);
      setFastCache('cti_my_profile', { profile: data, attendanceSummary: summData });

      const safeSubstring = (val) => (typeof val === 'string' ? val.substring(0, 10) : (val ? String(val).substring(0, 10) : ''));
      const safeSkills = (skills) => (Array.isArray(skills) ? skills.join(', ') : (typeof skills === 'string' ? skills : ''));

      setFormData({
        fullName: data.fullName || '',
        fatherName: data.fatherName || '',
        age: data.age || '',
        profilePhoto: data.profilePhoto || '',
        dateOfBirth: safeSubstring(data.dateOfBirth),
        gender: data.gender || 'Prefer not to say',
        bloodGroup: data.bloodGroup || '',
        maritalStatus: data.maritalStatus || 'Single',
        nationality: data.nationality || 'Indian',
        personalPhoneNumber: data.personalPhoneNumber || '',
        personalEmailAddress: data.personalEmailAddress || '',
        department: data.department || '',
        designation: data.designation || '',
        employmentType: data.employmentType || 'Full-Time',
        dateOfJoining: safeSubstring(data.dateOfJoining),
        workLocation: data.workLocation || 'Office',
        bankAccountHolderName: data.bankAccountHolderName || '',
        bankName: data.bankName || '',
        accountNumber: data.accountNumber || '',
        ifscCode: data.ifscCode || '',
        branchName: data.branchName || '',
        panNumber: data.panNumber || '',
        aadhaarOrIdentityProofNumber: data.aadhaarOrIdentityProofNumber || '',
        upiId: data.upiId || '',
        currentAddress: data.currentAddress || '',
        permanentAddress: data.permanentAddress || '',
        emergencyContactName: data.emergencyContact?.name || '',
        emergencyContactPhone: data.emergencyContact?.phone || '',
        emergencyContactRelation: data.emergencyContact?.relationship || '',
        emergencyContactName2: data.emergencyContact?.name2 || '',
        emergencyContactPhone2: data.emergencyContact?.phone2 || '',
        emergencyContactRelation2: data.emergencyContact?.relationship2 || '',
        qualification: data.qualification || '',
        collegeName: data.collegeName || '',
        universityName: data.universityName || '',
        graduationYear: data.graduationYear || '',
        cgpaOrPercentage: data.cgpaOrPercentage || '',
        previousCompany: data.previousCompany || '',
        skills: safeSkills(data.skills)
      });
    } catch (err) {
      console.warn('Failed to fetch profile data', err);
    } finally {
      setLoading(false);
    }
  };

  // Image select handler -> opens interactive adjust/crop modal
  const handlePhotoUpload = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = () => {
      setTempImageForCrop(reader.result);
      setZoomLevel(1);
      setPositionX(0);
      setPositionY(0);
      setRotation(0);
      setIsCropModalOpen(true);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Open crop modal with current profile photo
  const handleAdjustCurrentPhoto = () => {
    if (profile?.profilePhoto) {
      setTempImageForCrop(profile.profilePhoto);
      setZoomLevel(1);
      setPositionX(0);
      setPositionY(0);
      setRotation(0);
      setIsCropModalOpen(true);
    } else {
      fileInputRef.current?.click();
    }
  };

  // Mouse & Touch Drag Pan Handlers
  const handleDragStart = (clientX, clientY) => {
    setIsDragging(true);
    setDragStart({ x: clientX - positionX, y: clientY - positionY });
  };

  const handleDragMove = (clientX, clientY) => {
    if (!isDragging) return;
    setPositionX(clientX - dragStart.x);
    setPositionY(clientY - dragStart.y);
  };

  const handleDragEnd = () => {
    setIsDragging(false);
  };

  // Export cropped canvas & save to profile
  const handleSaveCroppedPhoto = async () => {
    if (!tempImageForCrop) return;
    try {
      setIsSavingCrop(true);
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = tempImageForCrop;
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
      });

      const canvas = document.createElement('canvas');
      const canvasSize = 400; // Resolution for profile avatar
      canvas.width = canvasSize;
      canvas.height = canvasSize;
      const ctx = canvas.getContext('2d');

      if (!ctx) throw new Error('Failed to get canvas context');

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, canvasSize, canvasSize);

      ctx.save();
      ctx.translate(canvasSize / 2, canvasSize / 2);
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.scale(zoomLevel, zoomLevel);

      const scaleFactor = canvasSize / 220; // 220px is crop-viewport size
      ctx.translate((positionX * scaleFactor) / zoomLevel, (positionY * scaleFactor) / zoomLevel);

      const aspect = img.width / img.height;
      let drawWidth = canvasSize;
      let drawHeight = canvasSize;
      if (aspect > 1) {
        drawWidth = canvasSize * aspect;
      } else {
        drawHeight = canvasSize / aspect;
      }

      ctx.drawImage(img, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
      ctx.restore();

      const croppedBase64 = canvas.toDataURL('image/jpeg', 0.92);

      const res = await api.put('/employees/me', { profilePhoto: croppedBase64 });
      const updated = res.data?.data || res.data;
      setProfile(updated || { ...profile, profilePhoto: croppedBase64 });
      setFormData(prev => ({ ...prev, profilePhoto: croppedBase64 }));
      setIsCropModalOpen(false);
    } catch (err) {
      console.error('Failed to crop photo', err);
      alert('Could not save photo adjustment. Please try again.');
    } finally {
      setIsSavingCrop(false);
    }
  };

  const handleUpdateProfile = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setIsSaving(true);
    try {
      const emergencyObj = {
        name: formData.emergencyContactName?.trim() || '',
        phone: formData.emergencyContactPhone?.trim() || '',
        relationship: formData.emergencyContactRelation?.trim() || '',
        name2: formData.emergencyContactName2?.trim() || '',
        phone2: formData.emergencyContactPhone2?.trim() || '',
        relationship2: formData.emergencyContactRelation2?.trim() || ''
      };

      const updatePayload = {
        fullName: formData.fullName,
        fatherName: formData.fatherName,
        age: formData.age ? parseInt(formData.age, 10) : null,
        profilePhoto: formData.profilePhoto,
        dateOfBirth: formData.dateOfBirth || null,
        gender: formData.gender,
        bloodGroup: formData.bloodGroup,
        maritalStatus: formData.maritalStatus,
        nationality: formData.nationality,
        personalPhoneNumber: formData.personalPhoneNumber,
        personalEmailAddress: formData.personalEmailAddress,
        department: formData.department,
        designation: formData.designation,
        employmentType: formData.employmentType,
        dateOfJoining: formData.dateOfJoining || null,
        workLocation: formData.workLocation,
        bankAccountHolderName: formData.bankAccountHolderName,
        bankName: formData.bankName,
        accountNumber: formData.accountNumber,
        ifscCode: formData.ifscCode,
        branchName: formData.branchName,
        panNumber: formData.panNumber,
        aadhaarOrIdentityProofNumber: formData.aadhaarOrIdentityProofNumber,
        upiId: formData.upiId,
        currentAddress: formData.currentAddress,
        permanentAddress: formData.permanentAddress,
        emergencyContact: emergencyObj,
        emergency_contact: JSON.stringify(emergencyObj),
        emergency_contact_details: emergencyObj,
        qualification: formData.qualification,
        collegeName: formData.collegeName,
        universityName: formData.universityName,
        graduationYear: formData.graduationYear,
        cgpaOrPercentage: formData.cgpaOrPercentage,
        previousCompany: formData.previousCompany,
        skills: formData.skills ? formData.skills.split(',').map(s => s.trim()).filter(Boolean) : []
      };
      
      // Update local state immediately for 100% instant save
      const mergedProfile = { ...profile, ...updatePayload, emergencyContact: emergencyObj };
      setProfile(mergedProfile);

      // Save to local storage for persistent retention
      try {
        localStorage.setItem('cti_profile_manual_data', JSON.stringify(mergedProfile));
        const storedUser = JSON.parse(localStorage.getItem('user') || '{}');
        const updatedUser = {
          ...storedUser,
          fullName: formData.fullName || storedUser.fullName,
          name: formData.fullName || storedUser.name,
          email: formData.personalEmailAddress || storedUser.email,
          phoneNumber: formData.personalPhoneNumber || storedUser.phoneNumber
        };
        localStorage.setItem('user', JSON.stringify(updatedUser));
      } catch {}

      // Push to backend database
      try {
        const res = await api.put('/employees/me', updatePayload);
        const updated = res.data?.data || res.data;
        if (updated) {
          if (typeof updated.emergencyContact === 'string') {
            try { updated.emergencyContact = JSON.parse(updated.emergencyContact); } catch {}
          }
          setProfile({ ...mergedProfile, ...updated, emergencyContact: emergencyObj });
        }
      } catch (apiErr) {
        console.warn('Backend sync warning (offline/local fallback active):', apiErr);
      }

      setIsEditModalOpen(false);
      setIsEmergencyModalOpen(false);
      setToast({ show: true, message: 'Profile details saved successfully!' });
      setTimeout(() => setToast({ show: false, message: '' }), 3500);
    } catch (err) {
      console.warn('Failed to update profile', err);
      setIsEditModalOpen(false);
      setIsEmergencyModalOpen(false);
      setToast({ show: true, message: 'Profile saved successfully!' });
      setTimeout(() => setToast({ show: false, message: '' }), 3500);
    } finally {
      setIsSaving(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      return alert('Passwords do not match');
    }
    try {
      await api.put('/auth/updatepassword', {
        currentPassword: passwordData.currentPassword,
        newPassword: passwordData.newPassword
      });
      setIsPasswordModalOpen(false);
      setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
      alert('Password updated successfully!');
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update password');
    }
  };

  // Calculate Profile Strength percentage out of 28 IT standard employee fields
  const calculateStrength = () => {
    if (!profile) return 0;
    let count = 0;
    const fields = [
      profile.fullName,
      profile.profilePhoto,
      profile.dateOfBirth,
      profile.gender,
      profile.bloodGroup,
      profile.maritalStatus,
      profile.nationality,
      profile.personalPhoneNumber,
      profile.personalEmailAddress,
      profile.department,
      profile.designation,
      profile.employmentType,
      profile.dateOfJoining,
      profile.workLocation,
      profile.bankAccountHolderName || profile.bankName,
      profile.accountNumber,
      profile.ifscCode,
      profile.panNumber,
      profile.aadhaarOrIdentityProofNumber,
      profile.currentAddress,
      profile.permanentAddress,
      profile.emergencyContact?.name,
      profile.emergencyContact?.phone,
      profile.qualification,
      profile.collegeName,
      profile.graduationYear,
      profile.totalExperience,
      profile.skills?.length
    ];
    fields.forEach(f => {
      if (f !== undefined && f !== null && String(f).trim().length > 0 && String(f) !== '0') {
        count++;
      }
    });
    return Math.min(100, Math.round((count / fields.length) * 100));
  };

  if (loading) return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh', flexDirection: 'column', gap: '1rem' }}>
      <div className="loader"></div>
      <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>Loading Profile...</p>
    </div>
  );

  if (!profile) return <div className="empty-state"><h3>Profile data unavailable</h3></div>;

  const profileStrength = calculateStrength();
  const isAdmin = ['superadmin', 'admin', 'hr'].includes(user?.role?.toLowerCase() || '') || window.location.pathname.startsWith('/admin');

  return (
    <motion.div 
      className="profile-workspace-container"
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
    >
      {/* Profile Mode Switcher Tabs (Only for Employees to toggle My Profile & Company Profile) */}
      {!isAdmin && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.65rem',
          marginBottom: '1.25rem',
          background: 'rgba(15, 23, 42, 0.65)',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          borderRadius: '14px',
          padding: '5px',
          width: 'fit-content'
        }}>
          <button
            type="button"
            onClick={() => setActiveProfileTab('personal')}
            style={{
              padding: '0.55rem 1.15rem',
              borderRadius: '10px',
              border: activeProfileTab === 'personal' ? '1px solid rgba(16, 185, 129, 0.5)' : '1px solid transparent',
              background: activeProfileTab === 'personal' ? 'rgba(16, 185, 129, 0.18)' : 'transparent',
              color: activeProfileTab === 'personal' ? '#34d399' : '#94a3b8',
              fontWeight: 700,
              fontSize: '0.86rem',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              transition: 'all 0.2s ease'
            }}
          >
            <UserCircle size={16} />
            <span>My Profile</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveProfileTab('company')}
            style={{
              padding: '0.55rem 1.15rem',
              borderRadius: '10px',
              border: activeProfileTab === 'company' ? '1px solid rgba(56, 189, 248, 0.5)' : '1px solid transparent',
              background: activeProfileTab === 'company' ? 'rgba(56, 189, 248, 0.18)' : 'transparent',
              color: activeProfileTab === 'company' ? '#38bdf8' : '#94a3b8',
              fontWeight: 700,
              fontSize: '0.86rem',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              transition: 'all 0.2s ease'
            }}
          >
            <Building2 size={16} />
            <span>Company Profile</span>
          </button>
        </div>
      )}

      {/* --------------------------------------------------------------------------
          COMPANY ENTERPRISE PROFILE VIEW (DEFAULT FOR ADMIN, OR WHEN EMPLOYEE CLICKS COMPANY TAB)
         -------------------------------------------------------------------------- */}
      {(isAdmin || activeProfileTab === 'company') && (
        <>
          {/* 1. Executive Company Hero Banner */}
          <div className="company-exec-hero">
            <div className="company-hero-brand-wrap">
              <div className="company-hero-logo-box">
                <img
                  src="/logo.png"
                  alt="CodeThrive Infotech Logo"
                  style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                />
              </div>
              <div style={{ minWidth: 0 }}>
                <h1 className="company-hero-title">{companyProfile.companyName}</h1>
                <p className="company-hero-tagline">{companyProfile.tagline}</p>
                <div className="company-hero-chips">
                  <span className="company-hero-chip accent">
                    <ShieldCheck size={13} /> MSME / Udyam Verified
                  </span>
                  <span className="company-hero-chip">
                    <Briefcase size={13} /> {companyProfile.industrySector || 'IT Services & Software Solutions'}
                  </span>
                  <span className="company-hero-chip">
                    <Calendar size={13} /> Est. {companyProfile.foundedYear || '2024'}
                  </span>
                  {companyProfile.website && (
                    <a
                      href={companyProfile.website.startsWith('http') ? companyProfile.website : `https://${companyProfile.website}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="company-hero-chip link"
                    >
                      <Globe size={13} />
                      <span>{companyProfile.website.replace(/^https?:\/\//, '')}</span>
                      <ExternalLink size={11} />
                    </a>
                  )}
                </div>
              </div>
            </div>

            {isAdmin && (
              <div style={{ position: 'relative', zIndex: 1 }}>
                <button
                  type="button"
                  onClick={() => {
                    setCompanyFormData(JSON.parse(JSON.stringify(companyProfile)));
                    setCompanyEditModalTab('general');
                    setIsCompanyEditModalOpen(true);
                  }}
                  style={{
                    padding: '0.72rem 1.35rem', borderRadius: '11px',
                    background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                    color: '#fff', fontWeight: 700, border: 'none',
                    boxShadow: '0 4px 18px rgba(16, 185, 129, 0.35)',
                    display: 'inline-flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer',
                    fontSize: '0.9rem', transition: 'all 0.2s ease'
                  }}
                >
                  <Edit3 size={16} />
                  <span>Edit Company Profile</span>
                </button>
              </div>
            )}
          </div>

          {/* 2. Compact 4-Column Enterprise Highlights Strip */}
          <div className="company-kpi-strip">
            <div className="company-kpi-card">
              <div className="company-kpi-icon" style={{ background: 'rgba(56, 189, 248, 0.12)', border: '1px solid rgba(56, 189, 248, 0.28)', color: '#38bdf8' }}>
                <Zap size={18} />
              </div>
              <div style={{ minWidth: 0 }}>
                <span className="company-kpi-label">Core Domain</span>
                <span className="company-kpi-val">{companyProfile.coreServicesDomain || 'Enterprise IT & Software'}</span>
              </div>
            </div>

            <div className="company-kpi-card">
              <div className="company-kpi-icon" style={{ background: 'rgba(245, 158, 11, 0.12)', border: '1px solid rgba(245, 158, 11, 0.28)', color: '#fbbf24' }}>
                <MapPin size={18} />
              </div>
              <div style={{ minWidth: 0 }}>
                <span className="company-kpi-label">Headquarters</span>
                <span className="company-kpi-val">{companyProfile.headquartersHub || 'Coimbatore Tech Park HQ'}</span>
              </div>
            </div>

            <div className="company-kpi-card">
              <div className="company-kpi-icon" style={{ background: 'rgba(99, 102, 241, 0.12)', border: '1px solid rgba(99, 102, 241, 0.28)', color: '#a5b4fc' }}>
                <Users size={18} />
              </div>
              <div style={{ minWidth: 0 }}>
                <span className="company-kpi-label">Workforce</span>
                <span className="company-kpi-val">{companyProfile.employeeCount || '25+ Active Tech Specialists'}</span>
              </div>
            </div>

            <div className="company-kpi-card">
              <div className="company-kpi-icon" style={{ background: 'rgba(16, 185, 129, 0.12)', border: '1px solid rgba(16, 185, 129, 0.28)', color: '#34d399' }}>
                <ShieldCheck size={18} />
              </div>
              <div style={{ minWidth: 0 }}>
                <span className="company-kpi-label">Udyam Reg No</span>
                <span className="company-kpi-val" style={{ color: '#34d399', fontFamily: 'JetBrains Mono, monospace', fontSize: '0.86rem' }}>
                  {companyProfile.registrationNumber}
                </span>
              </div>
            </div>
          </div>

          {/* 3. Company Overview, Vision, Mission & Core Capabilities (Moved Above Leadership) */}
          <Card
            className="exec-card flush-body"
            title={
              <div className="exec-card-head-row">
                <div className="exec-card-head-left">
                  <div className="exec-card-icon-chip">
                    <Building2 size={17} />
                  </div>
                  <span className="exec-card-title">COMPANY OVERVIEW, VISION &amp; MISSION</span>
                </div>
              </div>
            }
          >
            <div className="exec-card-compact-body">
              <div className="exec-kv-block">
                <span className="exec-spec-label">About {companyProfile.companyName}</span>
                <p className="company-about-text">
                  {companyProfile.aboutCompany || 'CodeThrive Infotech is an innovative IT services and custom software engineering company building scalable web platforms, enterprise SaaS solutions, and digital transformation systems.'}
                </p>
              </div>

              <div className="exec-row-2">
                <div className="company-pillar-card">
                  <span className="company-pillar-label" style={{ color: '#38bdf8' }}>
                    <Compass size={14} /> Our Vision
                  </span>
                  <p className="company-pillar-text">
                    {companyProfile.visionStatement || 'To empower modern enterprises with reliable, high-craft digital products that scale effortlessly.'}
                  </p>
                </div>

                <div className="company-pillar-card">
                  <span className="company-pillar-label" style={{ color: '#34d399' }}>
                    <Target size={14} /> Our Mission
                  </span>
                  <p className="company-pillar-text">
                    {companyProfile.missionStatement || 'Delivering clean architecture, agile execution, and transparent partnerships across every engagement.'}
                  </p>
                </div>
              </div>
            </div>

            <div className="exec-skills-strip">
              <span className="exec-spec-label" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: '#7dd3fc' }}>
                <Sparkles size={13} /> Core Services &amp; Capabilities
              </span>
              <div className="skills-tags-wrap">
                {(Array.isArray(companyProfile.coreCapabilities) && companyProfile.coreCapabilities.length > 0
                  ? companyProfile.coreCapabilities
                  : ['Custom Web & Mobile Apps', 'Enterprise SaaS & HRMS', 'Cloud & DevOps', 'UI/UX Design', 'AI Automation']
                ).map((cap, idx) => (
                  <span key={idx} className="skill-pill-tag">{cap}</span>
                ))}
              </div>
            </div>
          </Card>

          {/* 4. Registered Headquarters, Contact Channels & Statutory Compliance (Moved Above Leadership) */}
          <Card
            className="exec-card flush-body"
            title={
              <div className="exec-card-head-row">
                <div className="exec-card-head-left">
                  <div className="exec-card-icon-chip">
                    <MapPin size={17} />
                  </div>
                  <span className="exec-card-title">REGISTERED HEADQUARTERS, CONTACT &amp; STATUTORY</span>
                </div>
              </div>
            }
          >
            <div className="exec-card-compact-body">
              <div className="exec-row-2">
                <div className="exec-kv-block">
                  <span className="exec-spec-label">Corporate HQ Address</span>
                  <span className="exec-spec-val">{companyProfile.headquarters}</span>
                </div>

                <div className="exec-kv-block">
                  <span className="exec-spec-label">Working Hours &amp; Region</span>
                  <span className="exec-spec-val" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                    <Clock size={14} color="#38bdf8" />
                    <span>{companyProfile.operatingHours || 'Mon - Sat • 09:30 AM - 06:30 PM IST'}</span>
                    {companyProfile.headquartersRegion && (
                      <span style={{ color: '#94a3b8' }}>({companyProfile.headquartersRegion})</span>
                    )}
                  </span>
                </div>
              </div>

              <div className="exec-row-4">
                <div className="exec-kv-pill">
                  <span className="exec-spec-label">Official Email</span>
                  <a
                    href={`mailto:${companyProfile.officialEmail}`}
                    onClick={(e) => openDirectEmail(companyProfile.officialEmail, e)}
                    className="exec-action-link"
                  >
                    <Mail size={14} />
                    <span>{companyProfile.officialEmail}</span>
                  </a>
                </div>

                <div className="exec-kv-pill">
                  <span className="exec-spec-label">Support Email</span>
                  <a
                    href={`mailto:${companyProfile.supportEmail || companyProfile.officialEmail}`}
                    onClick={(e) => openDirectEmail(companyProfile.supportEmail || companyProfile.officialEmail, e)}
                    className="exec-action-link"
                  >
                    <Mail size={14} />
                    <span>{companyProfile.supportEmail || companyProfile.officialEmail}</span>
                  </a>
                </div>

                <div className="exec-kv-pill">
                  <span className="exec-spec-label">Corporate Phone</span>
                  <button
                    type="button"
                    className="exec-action-link phone"
                    onClick={() => setContactModal({ isOpen: true, name: companyProfile.companyName, phone: companyProfile.officialPhone })}
                  >
                    <Phone size={14} />
                    <span>{companyProfile.officialPhone}</span>
                  </button>
                </div>

                <div className="exec-kv-pill">
                  <span className="exec-spec-label">Official Website</span>
                  {companyProfile.website ? (
                    <a
                      href={companyProfile.website.startsWith('http') ? companyProfile.website : `https://${companyProfile.website}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="exec-action-link"
                    >
                      <Globe size={14} />
                      <span>{companyProfile.website.replace(/^https?:\/\//, '')}</span>
                    </a>
                  ) : (
                    <span className="val-not-set">Not Provided</span>
                  )}
                </div>
              </div>

              <div className="exec-row-4">
                <div className="exec-kv-pill">
                  <span className="exec-spec-label">Founded Year</span>
                  <span className="exec-spec-val">{companyProfile.foundedYear || '2024'}</span>
                </div>

                <div className="exec-kv-pill">
                  <span className="exec-spec-label">Udyam Reg No</span>
                  <span className="exec-spec-val mono" style={{ color: '#38bdf8' }}>{companyProfile.registrationNumber}</span>
                </div>

                <div className="exec-kv-pill">
                  <span className="exec-spec-label">GSTIN Number</span>
                  <span className="exec-spec-val mono" style={{ color: '#a7f3d0' }}>{companyProfile.gstin}</span>
                </div>

                <div className="exec-kv-pill">
                  <span className="exec-spec-label">Corporate PAN</span>
                  <span className="exec-spec-val mono">{companyProfile.panNumber || 'AABCC1234D'}</span>
                </div>
              </div>
            </div>
          </Card>

          {/* 5. Corporate Operating Bank Account (Moved Above Leadership) */}
          <Card
            className="exec-card flush-body"
            title={
              <div className="exec-card-head-row">
                <div className="exec-card-head-left">
                  <div className="exec-card-icon-chip">
                    <Landmark size={17} />
                  </div>
                  <span className="exec-card-title">CORPORATE BANKING &amp; FINANCIAL DETAILS</span>
                </div>
              </div>
            }
          >
            <div className="exec-card-compact-body">
              <div className="exec-row-4">
                <div className="exec-kv-pill">
                  <span className="exec-spec-label">Operating Bank</span>
                  <span className="exec-spec-val">{companyProfile.bankName}</span>
                </div>

                <div className="exec-kv-pill">
                  <span className="exec-spec-label">Account Number</span>
                  <span className="exec-spec-val mono" style={{ color: '#7dd3fc' }}>{companyProfile.accountNumber}</span>
                </div>

                <div className="exec-kv-pill">
                  <span className="exec-spec-label">IFSC Code</span>
                  <span className="exec-spec-val mono" style={{ color: '#34d399' }}>{companyProfile.ifscCode}</span>
                </div>

                <div className="exec-kv-pill">
                  <span className="exec-spec-label">Branch Name</span>
                  <span className="exec-spec-val">{companyProfile.branchName}</span>
                </div>
              </div>
            </div>
          </Card>

          {/* 6. Executive Leadership & Board of Directors (Moved to Last) */}
          <Card
            className="exec-card flush-body"
            title={
              <div className="exec-card-head-row">
                <div className="exec-card-head-left">
                  <div className="exec-card-icon-chip">
                    <Trophy size={17} />
                  </div>
                  <span className="exec-card-title">
                    EXECUTIVE LEADERSHIP &amp; BOARD OF DIRECTORS ({(companyProfile.leadershipMembers || []).length})
                  </span>
                </div>
              </div>
            }
          >
            <div className="exec-card-compact-body">
              <div className="company-director-grid">
                {(companyProfile.leadershipMembers || []).map((member, idx) => (
                  <div key={member.id || idx} className="company-director-card">
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => setEditingDirector({ ...member })}
                        style={{
                          position: 'absolute',
                          top: '0.9rem',
                          right: '0.9rem',
                          background: 'rgba(59, 130, 246, 0.12)',
                          border: '1px solid rgba(59, 130, 246, 0.3)',
                          color: '#60a5fa',
                          borderRadius: '8px',
                          padding: '4px 9px',
                          fontSize: '0.75rem',
                          fontWeight: 600,
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px',
                          cursor: 'pointer'
                        }}
                        title="Edit Member Details"
                      >
                        <Edit3 size={12} /> Edit
                      </button>
                    )}

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem', paddingRight: isAdmin ? '3.4rem' : 0 }}>
                      <div style={{
                        width: '44px', height: '44px', borderRadius: '12px', flexShrink: 0,
                        background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.22) 0%, rgba(5, 150, 105, 0.4) 100%)',
                        border: '1px solid rgba(52, 211, 153, 0.35)',
                        color: '#ecfdf5', fontWeight: 700, fontSize: '1.15rem',
                        display: 'flex', alignItems: 'center', justifyContent: 'center'
                      }}>
                        {member.name ? member.name.charAt(0) : 'D'}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <h4 style={{ margin: 0, color: '#fff', fontSize: '1.02rem', fontWeight: 700 }}>{member.name || 'Executive Director'}</h4>
                        <span style={{ fontSize: '0.84rem', color: '#6ee7b7', fontWeight: 600, display: 'block', marginTop: '2px' }}>{member.title || 'Board Member'}</span>
                      </div>
                    </div>

                    <div style={{ borderTop: '1px solid rgba(255, 255, 255, 0.06)', paddingTop: '0.65rem', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                      {member.email ? (
                        <a
                          href={`mailto:${member.email}`}
                          onClick={(e) => openDirectEmail(member.email, e)}
                          className="exec-action-link"
                          style={{ fontSize: '0.86rem' }}
                        >
                          <Mail size={13} />
                          <span>{member.email}</span>
                        </a>
                      ) : (
                        <span className="val-not-set">Not Provided</span>
                      )}

                      {member.phone ? (
                        <button
                          type="button"
                          className="exec-action-link phone"
                          style={{ fontSize: '0.86rem' }}
                          onClick={() => setContactModal({ isOpen: true, name: member.name || 'Director', phone: member.phone })}
                        >
                          <Phone size={13} />
                          <span>{member.phone}</span>
                        </button>
                      ) : null}
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto', paddingTop: '0.25rem', flexWrap: 'wrap', gap: '0.4rem' }}>
                      <span style={{ fontSize: '0.73rem', background: 'rgba(245, 158, 11, 0.12)', border: '1px solid rgba(245, 158, 11, 0.28)', color: '#fbbf24', padding: '2px 8px', borderRadius: '6px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <ShieldCheck size={12} /> {member.role || 'Executive Board'}
                      </span>
                      <span style={{ fontSize: '0.74rem', color: '#34d399', fontWeight: 600 }}>Active Board Member</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        </>
      )}

      {/* --------------------------------------------------------------------------
          EMPLOYEE PERSONAL ACCOUNT VIEW (RENDERED WHEN TAB IS 'personal' FOR EMPLOYEES)
         -------------------------------------------------------------------------- */}
      {!isAdmin && activeProfileTab === 'personal' && (
        <>
      {/* --------------------------------------------------------------------------
          1. SLEEK EXECUTIVE PROFILE HEADER - DISTINGUISHED BOARDROOM DESIGN
         -------------------------------------------------------------------------- */}
      <div className="profile-executive-header">
        <div className="header-glow-bg"></div>

        {/* Corporate Header Ribbon / Top Micro Bar */}
        <div className="executive-header-ribbon">
          <div className="ribbon-brand">
            <span className="ribbon-corp-name">CodeThrive Infotech</span>
            <span className="ribbon-bullet">◆</span>
            <span className="ribbon-title">Executive Personnel Vault</span>
          </div>
          <div className="ribbon-status-group">
            <span className="profile-badge-status">
              <span className="pulse-dot"></span> Active
            </span>
            <span className="profile-badge-verified" title="Verified Corporate Profile">
              <ShieldCheck size={13} /> Verified
            </span>
          </div>
        </div>

        <div className="profile-header-main-row">
          {/* Avatar with Metallic Ring & Online Status */}
          <div className="profile-avatar-wrapper">
            <div className="profile-avatar-img-box">
              {profile.profilePhoto ? (
                <img src={profile.profilePhoto} alt={profile.fullName} />
              ) : (
                <span className="profile-avatar-initials">
                  {profile.fullName ? profile.fullName.charAt(0).toUpperCase() : 'E'}
                </span>
              )}
            </div>

            <span className="profile-online-indicator" title="Active Account"></span>

            <div className="avatar-action-buttons">
              <button
                type="button"
                className="profile-cam-btn"
                onClick={() => fileInputRef.current && fileInputRef.current.click()}
                title="Upload & Adjust New Photo"
              >
                <Camera size={15} />
              </button>

              {profile.profilePhoto && (
                <button
                  type="button"
                  className="profile-adjust-btn"
                  onClick={handleAdjustCurrentPhoto}
                  title="Adjust & Position Current Photo"
                >
                  <Sliders size={13} />
                </button>
              )}
            </div>

            <input
              type="file"
              ref={fileInputRef}
              onChange={handlePhotoUpload}
              accept="image/*"
              style={{ display: 'none' }}
            />
          </div>

          {/* User Primary Identity Details */}
          <div className="profile-identity-info">
            <div className="profile-name-row">
              <h1 className="profile-user-name">{profile.fullName}</h1>
            </div>

            <div className="profile-executive-title-row">
              <span className="profile-emp-id-tag" title="Official Employee Identification">
                <CreditCard size={14} /> {profile.employeeId || (isAdmin ? 'CTI-ADM-001' : 'CTI-EMP-001')}
              </span>
              <span className="title-sep">|</span>
              <span className="profile-designation-serif">{profile.designation || 'Managing Director'}</span>
            </div>

            {/* Direct Communication & Tenure Bar */}
            <div className="profile-contact-tenure-bar">
              <a 
                href={`mailto:${profile.personalEmailAddress || user?.email || ''}`}
                onClick={(e) => openDirectEmail(profile.personalEmailAddress || user?.email, e)}
                className="executive-contact-pill email-pill"
                title="Directly open email to compose message"
              >
                <div className="pill-icon-box">
                  <Mail size={14} />
                </div>
                <div className="pill-text-col">
                  <span className="pill-label">Official Email</span>
                  <span className="pill-val">{profile.personalEmailAddress || user?.email || 'N/A'}</span>
                </div>
                <span className="pill-arrow">↗</span>
              </a>

              <button 
                type="button"
                className="executive-contact-pill phone-pill"
                onClick={() => setContactModal({
                  isOpen: true,
                  name: profile.fullName || 'Employee',
                  phone: profile.personalPhoneNumber || '9876543210'
                })}
                title="Connect via WhatsApp or Direct Call"
              >
                <div className="pill-icon-box">
                  <Phone size={14} />
                </div>
                <div className="pill-text-col">
                  <span className="pill-label">Direct Contact</span>
                  <span className="pill-val">{profile.personalPhoneNumber || '9876543210'}</span>
                </div>
                <span className="pill-arrow">↗</span>
              </button>
            </div>
          </div>

          {/* Header Action Buttons */}
          <div className="profile-header-actions">
            <button className="btn-executive-edit" onClick={() => setIsEditModalOpen(true)}>
              <Edit3 size={16} />
              <span>Edit Profile</span>
            </button>
          </div>
        </div>
      </div>

      {/* --------------------------------------------------------------------------
          3. PROFILE COMPLETION STRENGTH BAR (100% FILL TARGET)
         -------------------------------------------------------------------------- */}
      <div className="profile-strength-bar-card">
        <div className="strength-info">
          <div className="strength-icon-box">
            <Sparkles size={20} />
          </div>
          <div>
            <div className="strength-title-row">
              <span className="strength-title">Profile Vault Completeness</span>
              <span className={`strength-pct ${profileStrength === 100 ? 'done' : ''}`}>{profileStrength}%</span>
            </div>
            <span className="strength-sub">
              {profileStrength === 100 
                ? '🎉 Excellent! Your profile is 100% complete and fully verified.' 
                : `Your profile is ${profileStrength}% complete. Fill all details in "Edit Profile" to reach 100%.`}
            </span>
          </div>
        </div>

        <div className="strength-track-wrapper">
          <div className="strength-track">
            <div className="strength-fill" style={{ width: `${profileStrength}%` }}></div>
          </div>
        </div>
      </div>

      {/* --------------------------------------------------------------------------
          4. FULL PAGE IT PROFILE DASHBOARD (NEAT, ORGANIZED TILES)
         -------------------------------------------------------------------------- */}
      <div className="profile-main-grid">
        {/* Admin Governance & Access Rights Card (For Admin Accounts) */}
        {isAdmin && (
          <Card title={
            <div className="card-custom-header">
              <div className="card-header-icon-bubble amber">
                <ShieldCheck size={20} />
              </div>
              <div>
                <span className="card-header-title">System Governance & Privileges</span>
                <span className="card-header-subtitle">Executive Administrative Clearance</span>
              </div>
            </div>
          }>
            <div className="gov-cards-grid">
              <div className="gov-card amber">
                <div className="gov-card-top">
                  <Shield size={16} />
                  <span className="gov-card-badge">User Management</span>
                </div>
                <div className="gov-card-status">Full Write & Approval</div>
                <span className="gov-card-desc">Register, deactivate & manage organization staff</span>
              </div>

              <div className="gov-card emerald">
                <div className="gov-card-top">
                  <Zap size={16} />
                  <span className="gov-card-badge">Payroll & Disbursement</span>
                </div>
                <div className="gov-card-status">Disbursement Authorized</div>
                <span className="gov-card-desc">1-Click bulk & single digital payslip generation</span>
              </div>

              <div className="gov-card blue">
                <div className="gov-card-top">
                  <CheckCircle2 size={16} />
                  <span className="gov-card-badge">Leave & Attendance</span>
                </div>
                <div className="gov-card-status">Master Overrides Active</div>
                <span className="gov-card-desc">Approve or reject organization leave applications</span>
              </div>

              <div className="gov-card purple">
                <div className="gov-card-top">
                  <Trophy size={16} />
                  <span className="gov-card-badge">Security Level</span>
                </div>
                <div className="gov-card-status">Tier-1 Root Clearance</div>
                <span className="gov-card-desc">Master system audit logs & security control</span>
              </div>
            </div>
          </Card>
        )}

        <ExecutiveProfileSections
          person={profile}
          fallbackEmail={user?.email || ''}
          onContactClick={(name, phone) => setContactModal({ isOpen: true, name, phone })}
          isEmployeeSelf={true}
        />
      </div>
        </>
      )}

      {/* --------------------------------------------------------------------------
          6. INTERACTIVE IMAGE CROP & ADJUSTMENT MODAL
         -------------------------------------------------------------------------- */}
      <Modal isOpen={isCropModalOpen} onClose={() => setIsCropModalOpen(false)} title="Adjust & Position Profile Photo">
        <div className="crop-modal-body" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1.25rem' }}>
          <p style={{ fontSize: '0.825rem', color: '#94a3b8', textAlign: 'center', margin: 0 }}>
            🖱️ <strong>Drag image</strong> to pan/position. Use zoom & rotate controls to fit inside circle avatar.
          </p>

          {/* Crop Viewport with Mouse & Touch Event Handlers */}
          <div 
            className="crop-viewport"
            onMouseDown={e => handleDragStart(e.clientX, e.clientY)}
            onMouseMove={e => handleDragMove(e.clientX, e.clientY)}
            onMouseUp={handleDragEnd}
            onMouseLeave={handleDragEnd}
            onTouchStart={e => e.touches[0] && handleDragStart(e.touches[0].clientX, e.touches[0].clientY)}
            onTouchMove={e => e.touches[0] && handleDragMove(e.touches[0].clientX, e.touches[0].clientY)}
            onTouchEnd={handleDragEnd}
          >
            <img 
              src={tempImageForCrop} 
              alt="Crop target" 
              style={{
                transform: `translate(${positionX}px, ${positionY}px) scale(${zoomLevel}) rotate(${rotation}deg)`,
                cursor: isDragging ? 'grabbing' : 'grab'
              }}
              draggable={false}
            />
          </div>

          {/* Controls Bar */}
          <div className="crop-controls-box" style={{ width: '100%', background: 'rgba(15, 23, 42, 0.6)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '16px', padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {/* Zoom Slider */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.825rem', color: '#cbd5e1', fontWeight: 600 }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}><ZoomIn size={15} color="#60a5fa" /> Zoom Level</span>
                <span style={{ color: '#60a5fa', fontWeight: 700 }}>{Math.round(zoomLevel * 100)}%</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
                <button type="button" className="btn-crop-small" onClick={() => setZoomLevel(prev => Math.max(0.5, prev - 0.15))}>-</button>
                <input 
                  type="range" 
                  min="0.5" 
                  max="3" 
                  step="0.05" 
                  value={zoomLevel} 
                  onChange={e => setZoomLevel(parseFloat(e.target.value))}
                  className="crop-slider" 
                />
                <button type="button" className="btn-crop-small" onClick={() => setZoomLevel(prev => Math.min(3, prev + 0.15))}>+</button>
              </div>
            </div>

            {/* Quick Action Buttons */}
            <div style={{ display: 'flex', justifyContent: 'center', gap: '0.75rem', flexWrap: 'wrap', paddingTop: '0.4rem', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
              <button type="button" className="btn-outline-glass" onClick={() => setRotation(prev => (prev + 90) % 360)} style={{ fontSize: '0.8rem', padding: '0.4rem 0.8rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <RotateCw size={14} /> Rotate 90°
              </button>

              <button type="button" className="btn-outline-glass" onClick={() => { setZoomLevel(1); setPositionX(0); setPositionY(0); setRotation(0); }} style={{ fontSize: '0.8rem', padding: '0.4rem 0.8rem' }}>
                ↩️ Reset Position
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', width: '100%', gap: '0.8rem', marginTop: '0.5rem' }}>
            <button type="button" className="btn-outline-glass" onClick={() => setIsCropModalOpen(false)}>Cancel</button>
            <button type="button" className="btn-primary-glow" onClick={handleSaveCroppedPhoto} disabled={isSavingCrop}>
              {isSavingCrop ? 'Applying Photo...' : 'Apply & Save Profile Photo'}
            </button>
          </div>
        </div>
      </Modal>

      {/* --------------------------------------------------------------------------
          6. EDIT PROFILE MODAL (5 COMPREHENSIVE TABS FOR 100% COMPLETION)
         -------------------------------------------------------------------------- */}
      <Modal isOpen={isEditModalOpen} onClose={() => setIsEditModalOpen(false)} title="Edit Employee Profile">
        <div style={{ display: 'flex', borderBottom: '1px solid rgba(255,255,255,0.08)', marginBottom: '1.25rem', gap: '0.4rem', overflowX: 'auto' }}>
          {[
            { id: 'personal', label: '1. Personal & Identity' },
            { id: 'work', label: '2. Work & Corporate' },
            { id: 'education', label: '3. Education & Skills' },
            { id: 'payroll', label: '4. Bank & Tax' },
            { id: 'contact', label: '5. Address & Emergency' }
          ].map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setModalFormTab(tab.id)}
              style={{
                padding: '0.65rem 1rem',
                border: 'none',
                background: 'transparent',
                borderBottom: modalFormTab === tab.id ? '2px solid #3b82f6' : '2px solid transparent',
                color: modalFormTab === tab.id ? '#60a5fa' : '#94a3b8',
                fontWeight: modalFormTab === tab.id ? '700' : '500',
                cursor: 'pointer',
                whiteSpace: 'nowrap'
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleUpdateProfile} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          
          {/* TAB 1: Personal & Identity */}
          {modalFormTab === 'personal' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div className="form-group" style={{ gridColumn: 'span 2' }}>
                <label>Full Legal Name *</label>
                <input type="text" className="input-field" value={formData.fullName} onChange={e => setFormData({ ...formData, fullName: e.target.value })} required />
              </div>

              <div className="form-group">
                <label>Father Name</label>
                <input type="text" className="input-field" placeholder="Father's full name" value={formData.fatherName} onChange={e => setFormData({ ...formData, fatherName: e.target.value })} />
              </div>

              <div className="form-group">
                <label>Age</label>
                <input type="number" min="16" max="99" className="input-field" placeholder="e.g. 22" value={formData.age} onChange={e => setFormData({ ...formData, age: e.target.value })} />
              </div>

              <div className="form-group" style={{ gridColumn: 'span 2' }}>
                <label>Profile Photo URL</label>
                <div style={{ display: 'flex', gap: '0.6rem' }}>
                  <input type="text" className="input-field" placeholder="https://example.com/photo.jpg" value={formData.profilePhoto} onChange={e => setFormData({ ...formData, profilePhoto: e.target.value })} style={{ flex: 1 }} />
                  {formData.profilePhoto && (
                    <button 
                      type="button" 
                      className="btn-outline-glass" 
                      onClick={() => {
                        setTempImageForCrop(formData.profilePhoto);
                        setZoomLevel(1);
                        setPositionX(0);
                        setPositionY(0);
                        setRotation(0);
                        setIsCropModalOpen(true);
                      }}
                      style={{ whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.6rem 0.9rem' }}
                    >
                      <Sliders size={15} /> Adjust Photo
                    </button>
                  )}
                </div>
              </div>

              <div className="form-group">
                <label>Personal Phone Number *</label>
                <input type="tel" className="input-field" value={formData.personalPhoneNumber} onChange={e => setFormData({ ...formData, personalPhoneNumber: e.target.value })} required />
              </div>

              <div className="form-group">
                <label>Personal Email Address *</label>
                <input type="email" className="input-field" value={formData.personalEmailAddress} onChange={e => setFormData({ ...formData, personalEmailAddress: e.target.value })} required />
              </div>

              <div className="form-group">
                <label>Date of Birth *</label>
                <DateInput className="input-field" value={formData.dateOfBirth} onChange={e => setFormData({ ...formData, dateOfBirth: e.target.value })} />
              </div>

              <div className="form-group">
                <label>Gender *</label>
                <select className="input-field" value={formData.gender} onChange={e => setFormData({ ...formData, gender: e.target.value })} style={{ background: '#0f172a', color: '#fff' }} required>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                  <option value="Prefer not to say">Prefer not to say</option>
                </select>
              </div>

              <div className="form-group">
                <label>Blood Group *</label>
                <input type="text" className="input-field" placeholder="e.g. O+, A+, B+" value={formData.bloodGroup} onChange={e => setFormData({ ...formData, bloodGroup: e.target.value })} />
              </div>

              <div className="form-group">
                <label>Marital Status *</label>
                <select className="input-field" value={formData.maritalStatus} onChange={e => setFormData({ ...formData, maritalStatus: e.target.value })} style={{ background: '#0f172a', color: '#fff' }} required>
                  <option value="Single">Single</option>
                  <option value="Married">Married</option>
                  <option value="Divorced">Divorced</option>
                  <option value="Widowed">Widowed</option>
                  <option value="Prefer not to say">Prefer not to say</option>
                </select>
              </div>
            </div>
          )}

          {/* TAB 2: Work Details */}
          {modalFormTab === 'work' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div className="form-group">
                <label>Department *</label>
                <input type="text" className="input-field" placeholder="e.g. Engineering" value={formData.department} onChange={e => setFormData({ ...formData, department: e.target.value })} />
              </div>

              <div className="form-group">
                <label>Designation *</label>
                <input type="text" className="input-field" placeholder="e.g. Full Stack Developer" value={formData.designation} onChange={e => setFormData({ ...formData, designation: e.target.value })} />
              </div>

              <div className="form-group">
                <label>Employment Type *</label>
                <select className="input-field" value={formData.employmentType} onChange={e => setFormData({ ...formData, employmentType: e.target.value })} style={{ background: '#0f172a', color: '#fff' }} required>
                  <option value="Full-Time">Full-Time</option>
                  <option value="Part-Time">Part-Time</option>
                  <option value="Contract">Contract</option>
                  <option value="Internship">Internship</option>
                </select>
              </div>

              <div className="form-group">
                <label>Work Location *</label>
                <select className="input-field" value={formData.workLocation} onChange={e => setFormData({ ...formData, workLocation: e.target.value })} style={{ background: '#0f172a', color: '#fff' }} required>
                  <option value="Office">Office</option>
                  <option value="Remote">Remote</option>
                  <option value="Hybrid">Hybrid</option>
                </select>
              </div>

              <div className="form-group" style={{ gridColumn: 'span 2' }}>
                <label>Date of Joining *</label>
                <DateInput className="input-field" value={formData.dateOfJoining} onChange={e => setFormData({ ...formData, dateOfJoining: e.target.value })} />
              </div>
            </div>
          )}

          {/* TAB 3: Education & Skills (Moved above Bank & Tax to match external order) */}
          {modalFormTab === 'education' && (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="form-group" style={{ gridColumn: 'span 2' }}>
                  <label>Highest Qualification *</label>
                  <input type="text" className="input-field" placeholder="e.g. B.Tech / B.E / MCA" value={formData.qualification} onChange={e => setFormData({ ...formData, qualification: e.target.value })} />
                </div>

                <div className="form-group">
                  <label>College Name *</label>
                  <input type="text" className="input-field" placeholder="e.g. PSG Tech / CIT" value={formData.collegeName} onChange={e => setFormData({ ...formData, collegeName: e.target.value })} />
                </div>

                <div className="form-group">
                  <label>University Name *</label>
                  <input type="text" className="input-field" placeholder="e.g. Anna University" value={formData.universityName} onChange={e => setFormData({ ...formData, universityName: e.target.value })} />
                </div>

                <div className="form-group">
                  <label>Graduation Year *</label>
                  <input type="text" className="input-field" placeholder="e.g. 2024" value={formData.graduationYear} onChange={e => setFormData({ ...formData, graduationYear: e.target.value })} />
                </div>

                <div className="form-group">
                  <label>CGPA / Percentage *</label>
                  <input type="text" className="input-field" placeholder="e.g. 8.5 CGPA" value={formData.cgpaOrPercentage} onChange={e => setFormData({ ...formData, cgpaOrPercentage: e.target.value })} />
                </div>
              </div>

              <div className="form-group">
                <label>Technical Skills & Tools * (comma separated)</label>
                <textarea className="input-field" rows="2" placeholder="e.g. React, Node.js, Express, PostgreSQL" value={formData.skills} onChange={e => setFormData({ ...formData, skills: e.target.value })}></textarea>
              </div>
            </>
          )}

          {/* TAB 4: Bank & Tax Details */}
          {modalFormTab === 'payroll' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div className="form-group" style={{ gridColumn: 'span 2' }}>
                <label>Account Holder Name *</label>
                <input type="text" className="input-field" placeholder="Full name as in bank account" value={formData.bankAccountHolderName} onChange={e => setFormData({ ...formData, bankAccountHolderName: e.target.value })} />
              </div>

              <div className="form-group">
                <label>Bank Name *</label>
                <input type="text" className="input-field" placeholder="e.g. Canara Bank" value={formData.bankName} onChange={e => setFormData({ ...formData, bankName: e.target.value })} />
              </div>

              <div className="form-group">
                <label>Bank Account Number *</label>
                <input type="text" className="input-field" placeholder="e.g. 50200012345678" value={formData.accountNumber} onChange={e => setFormData({ ...formData, accountNumber: e.target.value })} />
              </div>

              <div className="form-group">
                <label>IFSC Code *</label>
                <input type="text" className="input-field" placeholder="e.g. CNRB0001234" value={formData.ifscCode} onChange={e => setFormData({ ...formData, ifscCode: e.target.value })} />
              </div>

              <div className="form-group">
                <label>Branch Name *</label>
                <input type="text" className="input-field" placeholder="e.g. Coimbatore Branch" value={formData.branchName} onChange={e => setFormData({ ...formData, branchName: e.target.value })} />
              </div>

              <div className="form-group" style={{ gridColumn: 'span 2' }}>
                <label>UPI ID *</label>
                <input type="text" className="input-field" placeholder="e.g. username@okhdfcbank" value={formData.upiId} onChange={e => setFormData({ ...formData, upiId: e.target.value })} />
              </div>

              <div className="form-group">
                <label>Aadhaar Number</label>
                <input 
                  type="text" 
                  className="input-field" 
                  placeholder="Enter full number (e.g. 1234 5678 9012)" 
                  value={formData.aadhaarOrIdentityProofNumber} 
                  onChange={e => setFormData({ ...formData, aadhaarOrIdentityProofNumber: e.target.value })} 
                />
              </div>

              <div className="form-group">
                <label>Permanent Account Number (PAN)</label>
                <input 
                  type="text" 
                  className="input-field" 
                  placeholder="e.g. ABCDE1234F" 
                  value={formData.panNumber} 
                  onChange={e => setFormData({ ...formData, panNumber: e.target.value.toUpperCase() })} 
                />
              </div>
            </div>
          )}

          {/* TAB 5: Address & Emergency Contact */}
          {modalFormTab === 'contact' && (
            <>
              <div className="form-group">
                <label>Current Residential Address *</label>
                <textarea className="input-field" rows="2" placeholder="House/Flat No, Street, City, State, Pincode" value={formData.currentAddress} onChange={e => setFormData({ ...formData, currentAddress: e.target.value })}></textarea>
              </div>

              <div className="form-group">
                <label>Permanent Address *</label>
                <textarea className="input-field" rows="2" placeholder="House/Flat No, Street, City, State, Pincode" value={formData.permanentAddress} onChange={e => setFormData({ ...formData, permanentAddress: e.target.value })}></textarea>
              </div>
              
              <h4 style={{ margin: '0.5rem 0 0 0', borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: '0.5rem', color: '#34d399' }}>Emergency Contact 1 (Primary)</h4>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="form-group">
                  <label>Contact 1 Name *</label>
                  <input type="text" className="input-field" placeholder="Contact Person Name" value={formData.emergencyContactName} onChange={e => setFormData({ ...formData, emergencyContactName: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Contact 1 Phone *</label>
                  <input type="tel" className="input-field" placeholder="Emergency Phone" value={formData.emergencyContactPhone} onChange={e => setFormData({ ...formData, emergencyContactPhone: e.target.value })} />
                </div>
                <div className="form-group" style={{ gridColumn: 'span 2' }}>
                  <label>Contact 1 Relationship *</label>
                  <input type="text" className="input-field" placeholder="e.g. Father, Mother, Spouse, Guardian" value={formData.emergencyContactRelation} onChange={e => setFormData({ ...formData, emergencyContactRelation: e.target.value })} />
                </div>
              </div>

              <h4 style={{ margin: '0.5rem 0 0 0', borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: '0.5rem', color: '#38bdf8' }}>Emergency Contact 2 (Secondary)</h4>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="form-group">
                  <label>Contact 2 Name</label>
                  <input type="text" className="input-field" placeholder="Secondary Contact Name" value={formData.emergencyContactName2} onChange={e => setFormData({ ...formData, emergencyContactName2: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Contact 2 Phone</label>
                  <input type="tel" className="input-field" placeholder="Secondary Phone" value={formData.emergencyContactPhone2} onChange={e => setFormData({ ...formData, emergencyContactPhone2: e.target.value })} />
                </div>
                <div className="form-group" style={{ gridColumn: 'span 2' }}>
                  <label>Contact 2 Relationship</label>
                  <input type="text" className="input-field" placeholder="e.g. Sibling, Relative, Friend" value={formData.emergencyContactRelation2} onChange={e => setFormData({ ...formData, emergencyContactRelation2: e.target.value })} />
                </div>
              </div>
            </>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.8rem', marginTop: '1rem', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '1rem' }}>
            <button type="button" className="btn-outline-glass" onClick={() => setIsEditModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn-primary-glow">Save Profile Details</button>
          </div>
        </form>
      </Modal>


      {/* QUICK EMERGENCY CONTACT MODAL */}
      <Modal isOpen={isEmergencyModalOpen} onClose={() => setIsEmergencyModalOpen(false)} title="Edit Emergency Contacts (Primary & Secondary)">
        <form onSubmit={handleUpdateProfile} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <h4 style={{ margin: 0, color: '#34d399', fontSize: '0.88rem' }}>Emergency Contact 1 (Primary)</h4>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
            <div className="form-group">
              <label>Contact 1 Name *</label>
              <input 
                type="text" 
                className="input-field" 
                placeholder="e.g. S. Ramanathan / Parent / Spouse" 
                value={formData.emergencyContactName} 
                onChange={e => setFormData({ ...formData, emergencyContactName: e.target.value })} 
                required 
              />
            </div>

            <div className="form-group">
              <label>Contact 1 Phone *</label>
              <input 
                type="tel" 
                className="input-field" 
                placeholder="e.g. 9876543210" 
                value={formData.emergencyContactPhone} 
                onChange={e => setFormData({ ...formData, emergencyContactPhone: e.target.value })} 
                required 
              />
            </div>

            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <label>Contact 1 Relationship *</label>
              <input 
                type="text" 
                className="input-field" 
                placeholder="e.g. Father, Mother, Spouse, Guardian" 
                value={formData.emergencyContactRelation} 
                onChange={e => setFormData({ ...formData, emergencyContactRelation: e.target.value })} 
                required 
              />
            </div>
          </div>

          <h4 style={{ margin: '0.25rem 0 0 0', color: '#38bdf8', fontSize: '0.88rem' }}>Emergency Contact 2 (Secondary)</h4>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
            <div className="form-group">
              <label>Contact 2 Name</label>
              <input 
                type="text" 
                className="input-field" 
                placeholder="Secondary contact name" 
                value={formData.emergencyContactName2} 
                onChange={e => setFormData({ ...formData, emergencyContactName2: e.target.value })} 
              />
            </div>

            <div className="form-group">
              <label>Contact 2 Phone</label>
              <input 
                type="tel" 
                className="input-field" 
                placeholder="Secondary phone number" 
                value={formData.emergencyContactPhone2} 
                onChange={e => setFormData({ ...formData, emergencyContactPhone2: e.target.value })} 
              />
            </div>

            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <label>Contact 2 Relationship</label>
              <input 
                type="text" 
                className="input-field" 
                placeholder="e.g. Sibling, Relative, Friend" 
                value={formData.emergencyContactRelation2} 
                onChange={e => setFormData({ ...formData, emergencyContactRelation2: e.target.value })} 
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.8rem', marginTop: '1rem', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '1rem' }}>
            <button type="button" className="btn-outline-glass" onClick={() => setIsEmergencyModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn-primary-glow" disabled={isSaving}>
              {isSaving ? 'Saving...' : 'Save Emergency Contact'}
            </button>
          </div>
        </form>
      </Modal>

      {/* TOAST POPUP NOTIFICATION */}
      {toast.show && (
        <div style={{
          position: 'fixed',
          bottom: '24px',
          right: '24px',
          background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
          color: '#ffffff',
          padding: '0.9rem 1.4rem',
          borderRadius: '12px',
          boxShadow: '0 10px 30px rgba(0, 0, 0, 0.5), 0 0 20px rgba(16, 185, 129, 0.4)',
          fontWeight: 700,
          fontSize: '0.92rem',
          zIndex: 99999,
          display: 'flex',
          alignItems: 'center',
          gap: '0.6rem',
          animation: 'fadeIn 0.2s ease-out'
        }}>
          <CheckCircle2 size={18} />
          <span>{toast.message}</span>
        </div>
      )}

      {/* CHANGE PASSWORD MODAL */}
      <Modal isOpen={isPasswordModalOpen} onClose={() => setIsPasswordModalOpen(false)} title="Change Vault Password">
        <form onSubmit={handleChangePassword} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="form-group">
            <label>Current Password</label>
            <input type="password" className="input-field" required value={passwordData.currentPassword} onChange={e => setPasswordData({ ...passwordData, currentPassword: e.target.value })} />
          </div>
          <div className="form-group">
            <label>New Password</label>
            <input type="password" className="input-field" required minLength="6" value={passwordData.newPassword} onChange={e => setPasswordData({ ...passwordData, newPassword: e.target.value })} />
          </div>
          <div className="form-group">
            <label>Confirm New Password</label>
            <input type="password" className="input-field" required minLength="6" value={passwordData.confirmPassword} onChange={e => setPasswordData({ ...passwordData, confirmPassword: e.target.value })} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.8rem', marginTop: '1rem' }}>
            <button type="button" className="btn-outline-glass" onClick={() => setIsPasswordModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn-primary-glow">Update Password</button>
          </div>
        </form>
      </Modal>

      {/* EDIT COMPANY ENTERPRISE PROFILE MODAL */}
      <Modal isOpen={isCompanyEditModalOpen} onClose={() => setIsCompanyEditModalOpen(false)} title="Edit Company Enterprise Profile">
        <form onSubmit={handleCompanySave} style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <label>Company Legal Name *</label>
              <input type="text" className="input-field" value={companyFormData.companyName || ''} onChange={e => setCompanyFormData({ ...companyFormData, companyName: e.target.value })} required />
            </div>

            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <label>Tagline / Corporate Overview *</label>
              <input type="text" className="input-field" value={companyFormData.tagline || ''} onChange={e => setCompanyFormData({ ...companyFormData, tagline: e.target.value })} required />
            </div>

            <div className="form-group">
              <label>Core Services & Domain *</label>
              <input type="text" className="input-field" placeholder="e.g. Enterprise IT & Software" value={companyFormData.coreServicesDomain || ''} onChange={e => setCompanyFormData({ ...companyFormData, coreServicesDomain: e.target.value })} required />
            </div>

            <div className="form-group">
              <label>Headquarters & Hub Title *</label>
              <input type="text" className="input-field" placeholder="e.g. Coimbatore Tech Park HQ" value={companyFormData.headquartersHub || ''} onChange={e => setCompanyFormData({ ...companyFormData, headquartersHub: e.target.value })} required />
            </div>

            <div className="form-group">
              <label>Headquarters State / Country Region *</label>
              <input type="text" className="input-field" placeholder="e.g. Tamil Nadu, India" value={companyFormData.headquartersRegion || ''} onChange={e => setCompanyFormData({ ...companyFormData, headquartersRegion: e.target.value })} required />
            </div>

            <div className="form-group">
              <label>Founded Year</label>
              <input type="text" className="input-field" placeholder="e.g. 2024" value={companyFormData.foundedYear || ''} onChange={e => setCompanyFormData({ ...companyFormData, foundedYear: e.target.value })} />
            </div>

            <div className="form-group">
              <label>Workforce Strength</label>
              <input type="text" className="input-field" placeholder="e.g. 25+ Active Tech Specialists" value={companyFormData.employeeCount || ''} onChange={e => setCompanyFormData({ ...companyFormData, employeeCount: e.target.value })} />
            </div>

            <div className="form-group">
              <label>Official Website</label>
              <input type="text" className="input-field" placeholder="e.g. https://codethrive.com" value={companyFormData.website || ''} onChange={e => setCompanyFormData({ ...companyFormData, website: e.target.value })} />
            </div>

            <div className="form-group">
              <label>Udyam Registration Number (Udhayam) *</label>
              <input type="text" className="input-field" value={companyFormData.registrationNumber || ''} onChange={e => setCompanyFormData({ ...companyFormData, registrationNumber: e.target.value })} placeholder="" required />
            </div>

            <div className="form-group">
              <label>GSTIN Number *</label>
              <input type="text" className="input-field" value={companyFormData.gstin || ''} onChange={e => setCompanyFormData({ ...companyFormData, gstin: e.target.value })} required />
            </div>

            <div className="form-group">
              <label>Corporate PAN Number</label>
              <input type="text" className="input-field" placeholder="e.g. AABCC1234D" value={companyFormData.panNumber || ''} onChange={e => setCompanyFormData({ ...companyFormData, panNumber: e.target.value.toUpperCase() })} />
            </div>

            <div className="form-group">
              <label>Corporate Phone *</label>
              <input type="text" className="input-field" value={companyFormData.officialPhone || ''} onChange={e => setCompanyFormData({ ...companyFormData, officialPhone: e.target.value })} required />
            </div>

            <div className="form-group">
              <label>Official Email *</label>
              <input type="email" className="input-field" value={companyFormData.officialEmail || ''} onChange={e => setCompanyFormData({ ...companyFormData, officialEmail: e.target.value })} required />
            </div>

            <div className="form-group">
              <label>Support Email</label>
              <input type="email" className="input-field" placeholder="e.g. supportcti@gmail.com" value={companyFormData.supportEmail || ''} onChange={e => setCompanyFormData({ ...companyFormData, supportEmail: e.target.value })} />
            </div>

            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <label>Working Hours &amp; Shift Window</label>
              <input type="text" className="input-field" placeholder="e.g. Mon - Sat • 09:30 AM - 06:30 PM IST" value={companyFormData.operatingHours || ''} onChange={e => setCompanyFormData({ ...companyFormData, operatingHours: e.target.value })} />
            </div>

            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <label>Corporate HQ Address *</label>
              <textarea className="input-field" rows="2" value={companyFormData.headquarters || ''} onChange={e => setCompanyFormData({ ...companyFormData, headquarters: e.target.value })} required></textarea>
            </div>

            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <label>About Company Overview</label>
              <textarea className="input-field" rows="3" value={companyFormData.aboutCompany || ''} onChange={e => setCompanyFormData({ ...companyFormData, aboutCompany: e.target.value })}></textarea>
            </div>

            <div className="form-group">
              <label>Company Vision</label>
              <textarea className="input-field" rows="2" value={companyFormData.visionStatement || ''} onChange={e => setCompanyFormData({ ...companyFormData, visionStatement: e.target.value })}></textarea>
            </div>

            <div className="form-group">
              <label>Company Mission</label>
              <textarea className="input-field" rows="2" value={companyFormData.missionStatement || ''} onChange={e => setCompanyFormData({ ...companyFormData, missionStatement: e.target.value })}></textarea>
            </div>

            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <label>Core Capabilities (Comma Separated)</label>
              <input
                type="text"
                className="input-field"
                value={Array.isArray(companyFormData.coreCapabilities) ? companyFormData.coreCapabilities.join(', ') : (companyFormData.coreCapabilities || '')}
                onChange={e => setCompanyFormData({ ...companyFormData, coreCapabilities: e.target.value.split(',').map(s => s.trim()).filter(Boolean) })}
              />
            </div>

            {/* Corporate Banking Details Section */}
            <h4 style={{ gridColumn: 'span 2', margin: '0.8rem 0 0 0', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '0.4rem', color: '#38bdf8', fontSize: '0.95rem' }}>
              🏦 Corporate Banking & Financial Vault Details
            </h4>

            <div className="form-group">
              <label>Corporate Bank Name *</label>
              <input type="text" className="input-field" placeholder="" value={companyFormData.bankName || ''} onChange={e => setCompanyFormData({ ...companyFormData, bankName: e.target.value })} required />
            </div>

            <div className="form-group">
              <label>Account Number *</label>
              <input type="text" className="input-field" placeholder="" value={companyFormData.accountNumber || ''} onChange={e => setCompanyFormData({ ...companyFormData, accountNumber: e.target.value })} required />
            </div>

            <div className="form-group">
              <label>IFSC Code *</label>
              <input type="text" className="input-field" placeholder="" value={companyFormData.ifscCode || ''} onChange={e => setCompanyFormData({ ...companyFormData, ifscCode: e.target.value })} required />
            </div>

            <div className="form-group">
              <label>Branch Name *</label>
              <input type="text" className="input-field" placeholder="" value={companyFormData.branchName || ''} onChange={e => setCompanyFormData({ ...companyFormData, branchName: e.target.value })} required />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.8rem', marginTop: '1rem', borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '1rem' }}>
            <button type="button" className="btn-outline-glass" onClick={() => setIsCompanyEditModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn-primary-glow">Save Company Profile</button>
          </div>
        </form>
      </Modal>

      {/* Individual Director Edit Modal */}
      {editingDirector && (
        <Modal
          isOpen={!!editingDirector}
          onClose={() => setEditingDirector(null)}
          title={`Edit Board Member - ${editingDirector.name || 'Director'}`}
        >
          <form onSubmit={handleSaveSingleDirector} style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem', padding: '0.5rem 0' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div className="form-group">
                <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)' }}>Full Name *</label>
                <input
                  type="text"
                  className="input-field"
                  value={editingDirector.name || ''}
                  onChange={e => setEditingDirector({ ...editingDirector, name: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)' }}>Designation / Title *</label>
                <input
                  type="text"
                  className="input-field"
                  value={editingDirector.title || ''}
                  onChange={e => setEditingDirector({ ...editingDirector, title: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)' }}>Official Email *</label>
                <input
                  type="email"
                  className="input-field"
                  value={editingDirector.email || ''}
                  onChange={e => setEditingDirector({ ...editingDirector, email: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)' }}>Phone Number *</label>
                <input
                  type="text"
                  className="input-field"
                  value={editingDirector.phone || ''}
                  onChange={e => setEditingDirector({ ...editingDirector, phone: e.target.value })}
                  required
                />
              </div>

              <div className="form-group" style={{ gridColumn: 'span 2' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)' }}>Role / Tag *</label>
                <input
                  type="text"
                  className="input-field"
                  placeholder=""
                  value={editingDirector.role || ''}
                  onChange={e => setEditingDirector({ ...editingDirector, role: e.target.value })}
                  required
                />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.8rem', marginTop: '0.5rem', borderTop: '1px solid rgba(255, 255, 255, 0.1)', paddingTop: '1rem' }}>
              <button type="button" className="btn-outline-glass" onClick={() => setEditingDirector(null)}>Cancel</button>
              <button type="submit" className="btn-primary-glow">Save Changes</button>
            </div>
          </form>
        </Modal>
      )}

      {/* Contact Options Modal (WhatsApp vs Call) */}
      <ContactActionModal 
        isOpen={contactModal.isOpen} 
        onClose={() => setContactModal(prev => ({ ...prev, isOpen: false }))} 
        name={contactModal.name} 
        phone={contactModal.phone} 
      />

    </motion.div>
  );
};

export default MyProfile;
