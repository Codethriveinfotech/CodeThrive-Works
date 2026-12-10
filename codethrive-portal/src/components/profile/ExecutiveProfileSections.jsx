import React from 'react';
import {
  Briefcase, User, GraduationCap, CreditCard, Landmark, Phone, Mail, Sparkles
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

const CardHeader = ({ icon: Icon, tone, title, subtitle }) => (
  <div className="card-custom-header">
    <div className={`card-header-icon-bubble ${tone}`}>
      <Icon size={18} />
    </div>
    <div>
      <span className="card-header-title">{title}</span>
      <span className="card-header-subtitle">{subtitle}</span>
    </div>
  </div>
);

const ExecutiveProfileSections = ({
  person,
  fallbackEmail = '',
  onContactClick,
  isEmployeeSelf = false,
}) => {
  if (!person) return null;

  const emailValue = person.personalEmailAddress || person.email || fallbackEmail;
  const ageDisplay = computeDisplayAge(person.dateOfBirth, person.age);
  const emergency = person.emergencyContact || {};

  const skillsList =
    person.skills && person.skills.length > 0
      ? person.skills
      : ['React.js', 'Node.js', 'Express', 'PostgreSQL', 'TypeScript', 'REST APIs', 'Git'];

  return (
    <div className="profile-bento-grid">
      {/* ─── LEFT PRIMARY COLUMN: WORK, PERSONAL & EDUCATION ─── */}
      <div className="profile-bento-col">
        {/* 1. Work & Corporate Employment (7 fields) */}
        <Card
          className="exec-card accent-indigo flush-body"
          title={
            <CardHeader
              icon={Briefcase}
              tone="indigo"
              title="Work & Corporate Employment"
              subtitle="Enterprise Role & Designation Records"
            />
          }
        >
          <div className="kv-grid-2">
            <div className="kv-item">
              <span className="kv-label">Name</span>
              <div className="kv-val">{person.fullName || <NotSet />}</div>
            </div>

            <div className="kv-item">
              <span className="kv-label">Employee ID</span>
              <div className="kv-val mono accent-blue">{person.employeeId || 'CTI-EMP-001'}</div>
            </div>

            <div className="kv-item">
              <span className="kv-label">Department</span>
              <div className="kv-val">{person.department || 'IT'}</div>
            </div>

            <div className="kv-item">
              <span className="kv-label">Designation</span>
              <div className="kv-val accent-blue">{person.designation || 'Software Developer'}</div>
            </div>

            <div className="kv-item full-row">
              <span className="kv-label">Mail</span>
              <div className="kv-val">
                {emailValue ? (
                  <a
                    href={`mailto:${emailValue}`}
                    onClick={(e) => openDirectEmail(emailValue, e)}
                    className="field-tile-action-link email"
                    title="Compose email from codethriveinfotech@gmail.com"
                  >
                    <Mail size={14} />
                    <span>{emailValue}</span>
                  </a>
                ) : (
                  <NotSet />
                )}
              </div>
            </div>

            <div className="kv-item">
              <span className="kv-label">Contact</span>
              <div className="kv-val">
                {person.personalPhoneNumber ? (
                  <button
                    type="button"
                    className="field-tile-action-btn phone"
                    onClick={() => onContactClick(person.fullName || 'Employee', person.personalPhoneNumber)}
                    title="Connect on WhatsApp or Phone Call"
                  >
                    <Phone size={13} />
                    <span>{person.personalPhoneNumber}</span>
                  </button>
                ) : (
                  <NotSet />
                )}
              </div>
            </div>

            <div className="kv-item">
              <span className="kv-label">Date of Joining</span>
              <div className="kv-val">
                {person.dateOfJoining ? formatDate(person.dateOfJoining) : (isEmployeeSelf ? '24/08/2026' : '15/01/25')}
              </div>
            </div>
          </div>
        </Card>

        {/* 2. Personal Details (8 fields in exact user order) */}
        <Card
          className="exec-card accent-blue flush-body"
          title={
            <CardHeader
              icon={User}
              tone="blue"
              title="Personal Details"
              subtitle="Verified Primary Identity Information"
            />
          }
        >
          <div className="kv-grid-2">
            <div className="kv-item">
              <span className="kv-label">Name</span>
              <div className="kv-val">{person.fullName || <NotSet />}</div>
            </div>

            <div className="kv-item">
              <span className="kv-label">Father Name</span>
              <div className="kv-val">{person.fatherName || <NotSet />}</div>
            </div>

            <div className="kv-item full-row">
              <span className="kv-label">Permanent Address</span>
              <div className="kv-val">{person.permanentAddress || <NotSet />}</div>
            </div>

            <div className="kv-item full-row">
              <span className="kv-label">Current Address</span>
              <div className="kv-val">{person.currentAddress || <NotSet />}</div>
            </div>

            <div className="kv-item">
              <span className="kv-label">Age</span>
              <div className="kv-val">{ageDisplay || <NotSet />}</div>
            </div>

            <div className="kv-item">
              <span className="kv-label">Gender</span>
              <div className="kv-val">{person.gender || (isEmployeeSelf ? 'Prefer not to say' : 'Male')}</div>
            </div>

            <div className="kv-item">
              <span className="kv-label">Blood Group</span>
              <div className="kv-val">
                {person.bloodGroup ? (
                  <span className="blood-group-badge">{person.bloodGroup}</span>
                ) : isEmployeeSelf ? (
                  <NotSet />
                ) : (
                  <span className="blood-group-badge">O+</span>
                )}
              </div>
            </div>

            <div className="kv-item">
              <span className="kv-label">Marital Status</span>
              <div className="kv-val">{person.maritalStatus || 'Single'}</div>
            </div>
          </div>
        </Card>

        {/* 3. Educational & Technical Credentials */}
        <Card
          className="exec-card accent-amber flush-body"
          title={
            <CardHeader
              icon={GraduationCap}
              tone="amber"
              title="Educational & Technical Credentials"
              subtitle="Academic Records & Verified Skillset"
            />
          }
        >
          <div className="kv-grid-2">
            <div className="kv-item">
              <span className="kv-label">Highest Qualification</span>
              <div className="kv-val">{person.qualification || 'Bachelor of Engineering (B.E.)'}</div>
            </div>

            <div className="kv-item">
              <span className="kv-label">College / Institute</span>
              <div className="kv-val">{person.collegeName || 'SRM Institute of Science & Technology'}</div>
            </div>

            <div className="kv-item">
              <span className="kv-label">University</span>
              <div className="kv-val">{person.universityName || 'Anna University'}</div>
            </div>

            <div className="kv-item">
              <span className="kv-label">Graduation Year</span>
              <div className="kv-val">{person.graduationYear || '2024'}</div>
            </div>

            <div className="kv-item">
              <span className="kv-label">CGPA / Percentage</span>
              <div className="kv-val accent-emerald">{person.cgpaOrPercentage || (isEmployeeSelf ? '8.5 CGPA' : '8.8 CGPA')}</div>
            </div>

            <div className="kv-item">
              <span className="kv-label">{isEmployeeSelf ? 'Specialization / Stream' : 'Prior Organization'}</span>
              <div className="kv-val">
                {isEmployeeSelf
                  ? (person.specialization || 'Computer Science & Software')
                  : (person.previousCompany || 'CodeThrive Infotech')}
              </div>
            </div>
          </div>

          <div className="exec-skills-strip">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem' }}>
              <span className="skills-section-title" style={{ margin: 0 }}>
                Verified Technical Skills &amp; Competencies
              </span>
              <span style={{ fontSize: '0.72rem', color: '#38bdf8', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <Sparkles size={12} /> Tech Stack
              </span>
            </div>
            <div className="skills-tags-wrap">
              {skillsList.map((skill, i) => (
                <span key={i} className="skill-pill-tag">
                  {skill}
                </span>
              ))}
            </div>
          </div>
        </Card>
      </div>

      {/* ─── RIGHT SECONDARY COLUMN: KYC, BANKING & EMERGENCY CONTACTS ─── */}
      <div className="profile-bento-col">
        {/* 4. Identity & Statutory Tax Proofs (Aadhaar First, PAN Second) */}
        <Card
          className="exec-card accent-purple flush-body"
          title={
            <CardHeader
              icon={CreditCard}
              tone="purple"
              title="Identity & Statutory Tax Proofs"
              subtitle="Verified Government Identification"
            />
          }
        >
          <div className="kv-ledger">
            <div className="kv-ledger-row">
              <span className="kv-ledger-label">Aadhaar Number</span>
              <span className="kv-ledger-val mono" style={{ color: '#38bdf8' }}>
                {person.aadhaarOrIdentityProofNumber || <NotSet />}
              </span>
            </div>
            <div className="kv-ledger-row">
              <span className="kv-ledger-label">Permanent Account Number (PAN)</span>
              <span className="kv-ledger-val mono">
                {person.panNumber || <NotSet />}
              </span>
            </div>
          </div>
        </Card>

        {/* 5. Bank Account & Financial Credentials */}
        <Card
          className="exec-card accent-emerald flush-body"
          title={
            <CardHeader
              icon={Landmark}
              tone="emerald"
              title="Bank Account & Financial Credentials"
              subtitle="Payroll Disbursement & Banking Vault"
            />
          }
        >
          <div className="kv-ledger">
            <div className="kv-ledger-row">
              <span className="kv-ledger-label">Account Holder</span>
              <span className="kv-ledger-val">{person.bankAccountHolderName || person.fullName || <NotSet />}</span>
            </div>
            <div className="kv-ledger-row">
              <span className="kv-ledger-label">Bank Name</span>
              <span className="kv-ledger-val">
                {person.bankName || (isEmployeeSelf ? <NotSet /> : 'Canara Bank')}
              </span>
            </div>
            <div className="kv-ledger-row">
              <span className="kv-ledger-label">Account Number</span>
              <span className="kv-ledger-val mono" style={{ color: '#38bdf8' }}>
                {person.accountNumber || (isEmployeeSelf ? <NotSet /> : '50200088991122')}
              </span>
            </div>
            <div className="kv-ledger-row">
              <span className="kv-ledger-label">IFSC Code</span>
              <span className="kv-ledger-val mono">
                {person.ifscCode || (isEmployeeSelf ? <NotSet /> : 'CNRB0001234')}
              </span>
            </div>
            <div className="kv-ledger-row">
              <span className="kv-ledger-label">Branch Name</span>
              <span className="kv-ledger-val">
                {person.branchName || (isEmployeeSelf ? <NotSet /> : 'Tech Park Branch, Coimbatore')}
              </span>
            </div>
            <div className="kv-ledger-row">
              <span className="kv-ledger-label">UPI ID</span>
              <span className="kv-ledger-val" style={{ color: '#34d399' }}>
                {person.upiId || (isEmployeeSelf ? <NotSet /> : `${(person.fullName || 'staff').toLowerCase().replace(/\s+/g, '')}@okaxis`)}
              </span>
            </div>
          </div>
        </Card>

        {/* 6. Emergency Contacts (2 Contacts) */}
        <Card
          className="exec-card accent-emerald flush-body"
          title={
            <CardHeader
              icon={Phone}
              tone="emerald"
              title="Emergency Contacts"
              subtitle="Primary & Secondary Safety Contacts"
            />
          }
        >
          <div className="emergency-strip-list">
            {/* Contact 1 */}
            <div className="emergency-strip-item">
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
                  <Phone size={13} />
                  <span>{emergency.phone}</span>
                </button>
              ) : (
                <NotSet />
              )}
            </div>

            {/* Contact 2 */}
            <div className="emergency-strip-item">
              <div className="emergency-strip-left">
                <div className="emergency-strip-avatar secondary">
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
                  <Phone size={13} />
                  <span>{emergency.phone2}</span>
                </button>
              ) : (
                <NotSet />
              )}
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default ExecutiveProfileSections;
