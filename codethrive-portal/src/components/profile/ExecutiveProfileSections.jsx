import React, { useState } from 'react';
import {
  Briefcase, User, GraduationCap, CreditCard, Landmark, Phone, Mail, Sparkles, ShieldCheck
} from 'lucide-react';
import Card from '../common/Card';
import { formatDate } from '../../utils/dateUtils';
import { openDirectEmail } from '../common/ContactActionModal';

const computeDisplayAge = (dob, explicitAge) => {
  if (explicitAge !== undefined && explicitAge !== null && String(explicitAge).trim() !== '') {
    const parsed = parseInt(explicitAge, 10);
    if (!isNaN(parsed) && parsed > 0) return `${parsed} Years`;
  }
  if (!dob) return null;
  const b = new Date(dob);
  if (isNaN(b.getTime())) return null;
  const t = new Date();
  let ag = t.getFullYear() - b.getFullYear();
  const m = t.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && t.getDate() < b.getDate())) ag--;
  return ag >= 0 ? `${ag} Years` : null;
};

const NotSet = () => <span className="val-not-set">Not Provided</span>;

const SectionHeader = ({ icon: Icon, title, subtitle, meta }) => (
  <div className="exec-card-head-row">
    <div className="exec-card-head-left">
      <div className="exec-card-icon-chip">
        <Icon size={17} />
      </div>
      <div className="exec-card-title-wrap">
        <span className="exec-card-title">{title}</span>
        {subtitle && <span className="exec-card-subtitle">· {subtitle}</span>}
      </div>
    </div>
    {meta && <span className="exec-card-meta-tag">{meta}</span>}
  </div>
);

const FILTER_TABS = [
  { id: 'all', label: 'All Sections' },
  { id: 'employment', label: 'Employment' },
  { id: 'personal', label: 'Personal' },
  { id: 'education', label: 'Education & Skills' },
  { id: 'financial', label: 'KYC & Banking' },
  { id: 'emergency', label: 'Emergency' },
];

const ExecutiveProfileSections = ({
  person,
  fallbackEmail = '',
  onContactClick,
  isEmployeeSelf = false,
}) => {
  const [activeFilter, setActiveFilter] = useState('all');

  if (!person) return null;

  const emailValue = person.personalEmailAddress || person.email || fallbackEmail;
  const ageDisplay = computeDisplayAge(person.dateOfBirth, person.age);
  const emergency = person.emergencyContact || {};

  const skillsList =
    person.skills && person.skills.length > 0
      ? person.skills
      : ['React.js', 'Node.js', 'Express', 'PostgreSQL', 'TypeScript', 'REST APIs', 'Git'];

  const showEmployment = activeFilter === 'all' || activeFilter === 'employment';
  const showPersonal = activeFilter === 'all' || activeFilter === 'personal';
  const showEducation = activeFilter === 'all' || activeFilter === 'education';
  const showFinancial = activeFilter === 'all' || activeFilter === 'financial';
  const showEmergency = activeFilter === 'all' || activeFilter === 'emergency';

  const aadhaarValue = person.aadhaarOrIdentityProofNumber;
  const panValue = person.panNumber;
  const bankNameDisplay = person.bankName || (isEmployeeSelf ? null : 'Canara Bank');
  const accountNoDisplay = person.accountNumber || (isEmployeeSelf ? null : '50200088991122');
  const ifscDisplay = person.ifscCode || (isEmployeeSelf ? null : 'CNRB0001234');
  const branchDisplay = person.branchName || (isEmployeeSelf ? null : 'Tech Park Branch, Coimbatore');
  const upiDisplay =
    person.upiId ||
    (isEmployeeSelf ? null : `${(person.fullName || 'staff').toLowerCase().replace(/\s+/g, '')}@okaxis`);

  return (
    <>
      {/* Section Filter Switcher */}
      <div className="exec-section-filter-bar">
        <div className="exec-filter-pills" role="tablist" aria-label="Profile Sections">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeFilter === tab.id}
              className={`exec-filter-pill ${activeFilter === tab.id ? 'active' : ''}`}
              onClick={() => setActiveFilter(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Sequential One-By-One Executive Cards */}
      <div className="profile-bento-grid">
        {/* 1. Work & Corporate Employment (7 fields) */}
        {showEmployment && (
          <Card
            className="exec-card flush-body"
            title={
              <SectionHeader
                icon={Briefcase}
                title="Work & Corporate Employment"
                subtitle="Role, department & communication"
                meta={person.department || 'IT'}
              />
            }
          >
            <div className="exec-card-compact-body">
              <div className="exec-row-4">
                <div className="exec-kv-pill">
                  <span className="exec-spec-label">Name</span>
                  <span className="exec-spec-val">{person.fullName || <NotSet />}</span>
                </div>

                <div className="exec-kv-pill">
                  <span className="exec-spec-label">Employee ID</span>
                  <span className="exec-id-chip">{person.employeeId || 'CTI-EMP-001'}</span>
                </div>

                <div className="exec-kv-pill">
                  <span className="exec-spec-label">Department</span>
                  <span className="exec-spec-val">{person.department || 'IT'}</span>
                </div>

                <div className="exec-kv-pill">
                  <span className="exec-spec-label">Designation</span>
                  <span className="exec-spec-val" style={{ color: '#93c5fd' }}>
                    {person.designation || 'Software Developer'}
                  </span>
                </div>
              </div>

              <div className="exec-row-work-bottom">
                <div className="exec-kv-pill">
                  <span className="exec-spec-label">Mail</span>
                  <span className="exec-spec-val">
                    {emailValue ? (
                      <a
                        href={`mailto:${emailValue}`}
                        onClick={(e) => openDirectEmail(emailValue, e)}
                        className="exec-action-link"
                        title="Compose email from codethriveinfotech@gmail.com"
                      >
                        <Mail size={14} />
                        <span>{emailValue}</span>
                      </a>
                    ) : (
                      <NotSet />
                    )}
                  </span>
                </div>

                <div className="exec-kv-pill">
                  <span className="exec-spec-label">Contact</span>
                  <span className="exec-spec-val">
                    {person.personalPhoneNumber ? (
                      <button
                        type="button"
                        className="exec-action-link phone"
                        onClick={() => onContactClick(person.fullName || 'Employee', person.personalPhoneNumber)}
                        title="Connect on WhatsApp or Phone Call"
                      >
                        <Phone size={14} />
                        <span>{person.personalPhoneNumber}</span>
                      </button>
                    ) : (
                      <NotSet />
                    )}
                  </span>
                </div>

                <div className="exec-kv-pill">
                  <span className="exec-spec-label">Date of Joining</span>
                  <span className="exec-spec-val">
                    {person.dateOfJoining ? formatDate(person.dateOfJoining) : (isEmployeeSelf ? '24/08/2026' : '15/01/25')}
                  </span>
                </div>
              </div>
            </div>
          </Card>
        )}

        {/* 2. Personal Details (8 fields in exact user order) */}
        {showPersonal && (
          <Card
            className="exec-card flush-body"
            title={
              <SectionHeader
                icon={User}
                title="Personal Details"
                subtitle="Identity & residential information"
              />
            }
          >
            <div className="exec-card-compact-body">
              <div className="exec-row-2">
                <div className="exec-kv-pill">
                  <span className="exec-spec-label">Name</span>
                  <span className="exec-spec-val">{person.fullName || <NotSet />}</span>
                </div>

                <div className="exec-kv-pill">
                  <span className="exec-spec-label">Father Name</span>
                  <span className="exec-spec-val">{person.fatherName || <NotSet />}</span>
                </div>
              </div>

              <div className="exec-row-2">
                <div className="exec-kv-block">
                  <span className="exec-spec-label">Permanent Address</span>
                  <span className="exec-spec-val">{person.permanentAddress || <NotSet />}</span>
                </div>

                <div className="exec-kv-block">
                  <span className="exec-spec-label">Current Address</span>
                  <span className="exec-spec-val">{person.currentAddress || <NotSet />}</span>
                </div>
              </div>

              <div className="exec-row-4">
                <div className="exec-kv-pill">
                  <span className="exec-spec-label">Age</span>
                  <span className="exec-spec-val">{ageDisplay || <NotSet />}</span>
                </div>

                <div className="exec-kv-pill">
                  <span className="exec-spec-label">Gender</span>
                  <span className="exec-spec-val">{person.gender || (isEmployeeSelf ? 'Prefer not to say' : 'Male')}</span>
                </div>

                <div className="exec-kv-pill">
                  <span className="exec-spec-label">Blood Group</span>
                  <span className="exec-spec-val">
                    {person.bloodGroup ? (
                      <span className="blood-group-badge">{person.bloodGroup}</span>
                    ) : isEmployeeSelf ? (
                      <NotSet />
                    ) : (
                      <span className="blood-group-badge">O+</span>
                    )}
                  </span>
                </div>

                <div className="exec-kv-pill">
                  <span className="exec-spec-label">Marital Status</span>
                  <span className="exec-spec-val">{person.maritalStatus || 'Single'}</span>
                </div>
              </div>
            </div>
          </Card>
        )}

        {/* 3. Educational & Technical Credentials (Prior Organization removed) */}
        {showEducation && (
          <Card
            className="exec-card flush-body"
            title={
              <SectionHeader
                icon={GraduationCap}
                title="Educational & Technical Credentials"
                subtitle="Academic records & core skills"
                meta={person.graduationYear || '2024'}
              />
            }
          >
            <div className="exec-card-compact-body">
              <div className="exec-row-3">
                <div className="exec-kv-block">
                  <span className="exec-spec-label">Highest Qualification</span>
                  <span className="exec-spec-val">{person.qualification || 'Bachelor of Engineering (B.E.)'}</span>
                </div>

                <div className="exec-kv-block">
                  <span className="exec-spec-label">College / Institute</span>
                  <span className="exec-spec-val">{person.collegeName || 'SRM Institute of Science & Technology'}</span>
                </div>

                <div className="exec-kv-block">
                  <span className="exec-spec-label">University</span>
                  <span className="exec-spec-val">{person.universityName || 'Anna University'}</span>
                </div>
              </div>

              <div className={isEmployeeSelf ? 'exec-row-3' : 'exec-row-2'}>
                <div className="exec-kv-pill">
                  <span className="exec-spec-label">Graduation Year</span>
                  <span className="exec-spec-val">{person.graduationYear || '2024'}</span>
                </div>

                <div className="exec-kv-pill">
                  <span className="exec-spec-label">CGPA / Percentage</span>
                  <span className="exec-spec-val" style={{ color: '#34d399' }}>
                    {person.cgpaOrPercentage || (isEmployeeSelf ? '8.5 CGPA' : '8.8 CGPA')}
                  </span>
                </div>

                {isEmployeeSelf && (
                  <div className="exec-kv-pill">
                    <span className="exec-spec-label">Specialization</span>
                    <span className="exec-spec-val">
                      {person.specialization || 'Computer Science & Software'}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="exec-skills-strip">
              <span className="exec-spec-label" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: '#7dd3fc' }}>
                <Sparkles size={13} /> Tech Stack
              </span>
              <div className="skills-tags-wrap">
                {skillsList.map((skill, i) => (
                  <span key={i} className="skill-pill-tag">
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          </Card>
        )}

        {/* 4. Identity & Statutory Tax Proofs (Aadhaar First, PAN Second) */}
        {showFinancial && (
          <Card
            className="exec-card flush-body"
            title={
              <SectionHeader
                icon={CreditCard}
                title="Identity & Statutory Tax Proofs"
                subtitle="Government identification & tax compliance"
                meta={aadhaarValue && panValue ? 'Verified' : 'KYC'}
              />
            }
          >
            <div className="exec-card-compact-body">
              <div className="exec-row-2">
                <div className="exec-kyc-row">
                  <div className="exec-kyc-left">
                    <span className="exec-spec-label">Aadhaar Number</span>
                    <span className="exec-spec-val mono" style={{ color: aadhaarValue ? '#7dd3fc' : undefined }}>
                      {aadhaarValue || <NotSet />}
                    </span>
                  </div>
                  <span className={`exec-kyc-status ${aadhaarValue ? 'verified' : 'pending'}`}>
                    <span className="exec-kyc-dot" />
                    {aadhaarValue ? 'On File' : 'Pending'}
                  </span>
                </div>

                <div className="exec-kyc-row">
                  <div className="exec-kyc-left">
                    <span className="exec-spec-label">Permanent Account Number (PAN)</span>
                    <span className="exec-spec-val mono">
                      {panValue || <NotSet />}
                    </span>
                  </div>
                  <span className={`exec-kyc-status ${panValue ? 'verified' : 'pending'}`}>
                    <span className="exec-kyc-dot" />
                    {panValue ? 'On File' : 'Pending'}
                  </span>
                </div>
              </div>
            </div>
          </Card>
        )}

        {/* 5. Bank Account & Financial Credentials (Exact Order: Holder Name, Bank Name, Account No, IFSC, Branch, UPI ID) */}
        {showFinancial && (
          <Card
            className="exec-card flush-body"
            title={
              <SectionHeader
                icon={Landmark}
                title="Bank Account & Financial Credentials"
                subtitle="Payroll disbursement & salary account"
                meta="Payroll"
              />
            }
          >
            <div className="exec-card-compact-body">
              <div className="exec-row-3">
                <div className="exec-kv-pill">
                  <span className="exec-spec-label">Account Holder</span>
                  <span className="exec-spec-val">{person.bankAccountHolderName || person.fullName || <NotSet />}</span>
                </div>

                <div className="exec-kv-pill">
                  <span className="exec-spec-label">Bank Name</span>
                  <span className="exec-spec-val">{bankNameDisplay || <NotSet />}</span>
                </div>

                <div className="exec-kv-pill">
                  <span className="exec-spec-label">Account Number</span>
                  <span className="exec-spec-val mono" style={{ color: accountNoDisplay ? '#7dd3fc' : undefined }}>
                    {accountNoDisplay || <NotSet />}
                  </span>
                </div>
              </div>

              <div className="exec-row-3">
                <div className="exec-kv-pill">
                  <span className="exec-spec-label">IFSC Code</span>
                  <span className="exec-spec-val mono">{ifscDisplay || <NotSet />}</span>
                </div>

                <div className="exec-kv-pill">
                  <span className="exec-spec-label">Branch Name</span>
                  <span className="exec-spec-val">{branchDisplay || <NotSet />}</span>
                </div>

                <div className="exec-kv-pill">
                  <span className="exec-spec-label">UPI ID</span>
                  <span className="exec-spec-val" style={{ color: upiDisplay ? '#6ee7b7' : undefined }}>
                    {upiDisplay || <NotSet />}
                  </span>
                </div>
              </div>
            </div>
          </Card>
        )}

        {/* 6. Emergency Contacts (2 Contacts) */}
        {showEmergency && (
          <Card
            className="exec-card flush-body"
            title={
              <SectionHeader
                icon={ShieldCheck}
                title="Emergency Contacts"
                subtitle="Primary & secondary safety contacts"
                meta="2 Contacts"
              />
            }
          >
            <div className="exec-card-compact-body">
              <div className="exec-row-2">
                {/* Contact 1 */}
                <div className="emergency-card-tile">
                  <div className="emergency-strip-left">
                    <div className="emergency-strip-avatar">
                      {emergency.name ? emergency.name.charAt(0).toUpperCase() : '1'}
                    </div>
                    <div>
                      <div className="emergency-strip-name">
                        <span>{emergency.name || <NotSet />}</span>
                        <span className="emergency-contact-badge">Primary</span>
                      </div>
                      <div className="emergency-strip-meta">
                        Relationship: {emergency.relationship || 'Not Provided'}
                      </div>
                    </div>
                  </div>
                  {emergency.phone ? (
                    <button
                      type="button"
                      className="emergency-phone-pill"
                      onClick={() => onContactClick(emergency.name || 'Emergency Contact 1', emergency.phone)}
                      title="WhatsApp or Direct Call"
                    >
                      <Phone size={14} />
                      <span>{emergency.phone}</span>
                    </button>
                  ) : (
                    <NotSet />
                  )}
                </div>

                {/* Contact 2 */}
                <div className="emergency-card-tile">
                  <div className="emergency-strip-left">
                    <div className="emergency-strip-avatar">
                      {emergency.name2 ? emergency.name2.charAt(0).toUpperCase() : '2'}
                    </div>
                    <div>
                      <div className="emergency-strip-name">
                        <span>{emergency.name2 || <NotSet />}</span>
                        <span className="emergency-contact-badge secondary">Secondary</span>
                      </div>
                      <div className="emergency-strip-meta">
                        Relationship: {emergency.relationship2 || 'Not Provided'}
                      </div>
                    </div>
                  </div>
                  {emergency.phone2 ? (
                    <button
                      type="button"
                      className="emergency-phone-pill"
                      onClick={() => onContactClick(emergency.name2 || 'Emergency Contact 2', emergency.phone2)}
                      title="WhatsApp or Direct Call"
                    >
                      <Phone size={14} />
                      <span>{emergency.phone2}</span>
                    </button>
                  ) : (
                    <NotSet />
                  )}
                </div>
              </div>
            </div>
          </Card>
        )}
      </div>
    </>
  );
};

export default ExecutiveProfileSections;
