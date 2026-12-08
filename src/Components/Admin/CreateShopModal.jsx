import React, { useState } from 'react';
import {
  X,
  Store,
  Phone,
  Mail,
  Lock,
  Layers,
  Copy,
  Check,
  ShieldCheck,
  Send,
  AlertTriangle,
  CheckCircle2
} from 'lucide-react';
import { createShop, updateStoreApplicationStatus } from '../../Data/mallStore';
import { sendRetailerCredentialsEmail } from '../../Services/emailService';
import { isAuthConfigured } from '../../Services/authService';

const generateTempPassword = () => {
  const bytes = new Uint8Array(12);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  const token = Array.from(bytes, (byte) => byte.toString(36).padStart(2, '0'))
    .join('')
    .slice(0, 14);
  return `Sc!${token}`;
};

const DEPARTMENT_OPTIONS = [
  { id: 'fashion', name: 'Fashion & Apparel' },
  { id: 'streetwear', name: 'Streetwear & Sneakers' },
  { id: 'cafes', name: 'Cafes & Dining' },
  { id: 'tech', name: 'Electronics & Tech' },
  { id: 'beauty', name: 'Beauty & Fragrance' },
  { id: 'home', name: 'Home & Living' },
  { id: 'luxury', name: 'Jewelry & Luxury' },
  { id: 'custom', name: 'Custom' }
];

const CreateShopModal = ({ isOpen, onClose, onShopCreated, initialData = null }) => {
  const [shopName, setShopName] = useState('');
  const [selectedDeptOption, setSelectedDeptOption] = useState('Fashion & Apparel');
  const [customDepartment, setCustomDepartment] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState(() => generateTempPassword());
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [successData, setSuccessData] = useState(null);
  const [copied, setCopied] = useState(false);

  React.useEffect(() => {
    if (initialData && isOpen) {
      setShopName(initialData.storeName || initialData.store_name || '');
      setPhone(initialData.phone || '');
      setEmail(initialData.email || '');
      setDescription(initialData.description || '');

      const dept = initialData.department || 'Fashion & Apparel';
      const matched = DEPARTMENT_OPTIONS.find((d) => d.name.toLowerCase() === dept.toLowerCase() && d.id !== 'custom');
      if (matched) {
        setSelectedDeptOption(matched.name);
      } else {
        setSelectedDeptOption('Custom');
        setCustomDepartment(dept === 'Custom' ? '' : dept);
      }
    }
  }, [initialData, isOpen]);

  if (!isOpen) return null;

  const handleResetAndClose = () => {
    setShopName('');
    setSelectedDeptOption('Fashion & Apparel');
    setCustomDepartment('');
    setPhone('');
    setEmail('');
    setPassword(generateTempPassword());
    setDescription('');
    setIsSubmitting(false);
    setSubmitError('');
    setSuccessData(null);
    setCopied(false);
    onClose();
  };

  const handleCopyCredentials = () => {
    if (!successData) return;
    const credText = `SingleCart Retailer Credentials
---------------------------------
Store Name:     ${successData.shopName}
Department:     ${successData.department}
Mobile Number:  ${successData.phone}
Manager Email:  ${successData.email}
Password:       ${successData.password}
Portal URL:     ${window.location.origin}/retailer/login
---------------------------------
Log in using either your Email or Mobile Number.`;

    navigator.clipboard.writeText(credText).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!shopName.trim() || !email.trim() || !phone.trim() || !password.trim()) return;

    setIsSubmitting(true);

    const isCustom = selectedDeptOption === 'Custom' || selectedDeptOption === '+ Custom Department...';
    const effectiveDepartment = isCustom
      ? (customDepartment.trim() || 'Custom Boutique')
      : selectedDeptOption;

    const categorySlug = isCustom
      ? effectiveDepartment.toLowerCase().replace(/[^a-z0-9]/g, '-') || 'general'
      : (DEPARTMENT_OPTIONS.find((d) => d.name === selectedDeptOption)?.id || 'fashion');

    setSubmitError('');

    try {
      // 1. Create the Supabase Auth account first. The auth trigger creates the
      //    profile row, and this returns the user id the storefront is bound to.
      const emailResult = await sendRetailerCredentialsEmail({
        storeName: shopName.trim(),
        department: effectiveDepartment,
        email: email.trim(),
        phone: phone.trim(),
        password: password.trim(),
        loginUrl: `${window.location.origin}/retailer/login`,
        adminEmail: 'qazia7513@gmail.com'
      });

      if (isAuthConfigured && !emailResult.supabaseSent) {
        throw new Error(
          emailResult.supabaseError
            ? `Could not create the retailer login: ${emailResult.supabaseError}`
            : 'Could not create the retailer login account.'
        );
      }

      // 2. Persist the storefront profile (upsert enriches the trigger-created row)
      const newShop = await createShop({
        id: emailResult.supabaseUserId || undefined,
        shop_name: shopName.trim(),
        department: effectiveDepartment,
        category: categorySlug,
        location_in_mall: 'Verified Online Store',
        phone: phone.trim(),
        email: email.trim().toLowerCase(),
        description: description.trim() || 'Curated official brand store inside SingleCart Digital Mall.',
        accent_color: '#3b82f6',
        delivery_estimated: '1-3 Business Days'
      });

      // 3. If tied to an application, mark application as Approved
      if (initialData && (initialData.id || initialData.applicationId)) {
        const appId = initialData.id || initialData.applicationId;
        await updateStoreApplicationStatus(appId, 'Approved');
      }

      setSuccessData({
        shopName: newShop.shop_name,
        department: effectiveDepartment,
        phone: phone.trim(),
        email: email.trim(),
        password: password.trim(),
        adminEmail: 'qazia7513@gmail.com',
        emailResult,
        shop: newShop
      });

      if (onShopCreated) onShopCreated(newShop);
    } catch (err) {
      console.error('Failed to provision storefront:', err);
      setSubmitError(err.message || 'Failed to provision the storefront. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const credentialsEmailSent = Boolean(successData?.emailResult?.emailjsSent);
  const credentialsEmailConfigured = Boolean(successData?.emailResult?.emailjsConfigured);

  return (
    <div className="modal-backdrop" onClick={handleResetAndClose}>
      <div className="modal-dialog" style={{ maxWidth: '560px' }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3 style={{ fontSize: '1.25rem', fontWeight: '800' }}>
              {successData ? 'Storefront Successfully Provisioned' : 'Onboard New Mall Retailer'}
            </h3>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {successData
                ? 'Storefront created & credentials generated'
                : 'Provision vendor online storefront & credentials'}
            </span>
          </div>
          <button className="close-drawer-btn" onClick={handleResetAndClose}>
            <X size={20} />
          </button>
        </div>

        {successData ? (
          <div className="modal-body" style={{ padding: '24px' }}>
            <div className="admin-creds-card">

              <div className="creds-row">
                <span className="creds-label">Store Name:</span>
                <strong className="creds-val">{successData.shopName}</strong>
              </div>

              <div className="creds-row">
                <span className="creds-label">Department:</span>
                <span style={{ fontSize: '0.85rem', fontWeight: '600', color: 'var(--accent-gold)' }}>{successData.department}</span>
              </div>

              <div className="creds-row">
                <span className="creds-label">Recipient Email:</span>
                <strong className="creds-val">{successData.email}</strong>
              </div>

              <div className="creds-row">
                <span className="creds-label">Mobile Number:</span>
                <strong className="creds-val">{successData.phone}</strong>
              </div>

              <div className="creds-row last">
                <span className="creds-label">Access Password:</span>
                <code className="admin-creds-code">
                  {successData.password}
                </code>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '8px',
                marginTop: '14px',
                padding: '10px 14px',
                borderRadius: '8px',
                fontSize: '0.82rem',
                lineHeight: 1.45,
                background: credentialsEmailSent
                  ? 'rgba(16, 185, 129, 0.12)'
                  : 'rgba(234, 88, 12, 0.12)',
                border: credentialsEmailSent
                  ? '1px solid rgba(16, 185, 129, 0.3)'
                  : '1px solid rgba(234, 88, 12, 0.35)',
                color: credentialsEmailSent ? '#10b981' : '#f59e0b'
              }}
            >
              {credentialsEmailSent ? (
                <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: '1px' }} />
              ) : (
                <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: '1px' }} />
              )}
              <span>
                {credentialsEmailSent ? (
                  <>
                    Credentials email sent to <strong>{successData.email}</strong>.
                  </>
                ) : credentialsEmailConfigured ? (
                  <>
                    Automatic email delivery failed. Use <strong>Send via Gmail</strong> or copy the
                    credentials below.
                  </>
                ) : (
                  <>
                    Automatic email is not configured for this deployment. Use{' '}
                    <strong>Send via Gmail</strong> or copy the credentials below.
                  </>
                )}
              </span>
            </div>

            <div className="admin-info-card">
              <ShieldCheck size={18} style={{ flexShrink: 0 }} />
              <span>
                <strong>Dual-Identifier Login Enabled:</strong> Retailer can log in using <strong>either Email OR Mobile Number</strong> with this password.
              </span>
            </div>

            <div style={{ display: 'flex', gap: '10px', marginTop: '16px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn-secondary"
                onClick={handleCopyCredentials}
                style={{ flex: 1, minWidth: '180px', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '6px' }}
              >
                {copied ? <Check size={16} color="#10b981" /> : <Copy size={16} />}
                <span>{copied ? 'Copied to Clipboard!' : 'Copy Credentials'}</span>
              </button>

              {successData.emailResult?.gmailComposeUrl && (
                <a
                  href={successData.emailResult.gmailComposeUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-secondary"
                  style={{
                    flex: 1,
                    minWidth: '180px',
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    gap: '6px',
                    textDecoration: 'none',
                    color: 'inherit'
                  }}
                >
                  <Mail size={16} />
                  <span>Send via Gmail</span>
                </a>
              )}
            </div>

            {successData.emailResult?.mailtoLink && (
              <a
                href={successData.emailResult.mailtoLink}
                style={{
                  display: 'block',
                  textAlign: 'center',
                  marginTop: '10px',
                  fontSize: '0.78rem',
                  color: 'var(--text-muted)'
                }}
              >
                Open in your mail app instead
              </a>
            )}

            <div style={{ marginTop: '16px' }}>
              <button
                type="button"
                className="btn-create-shop"
                style={{ width: '100%', justifyContent: 'center' }}
                onClick={handleResetAndClose}
              >
                <span>Done & View in Directory</span>
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="modal-body" style={{ maxHeight: '70vh', overflowY: 'auto' }}>
              {/* Store Name */}
              <div className="form-group">
                <label className="form-label">
                  <Store size={13} style={{ display: 'inline', marginRight: '6px' }} />
                  Store / Brand Name
                </label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g., Nova Artisan Bakery"
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  required
                />
              </div>

              {/* Mall Department with Custom Option */}
              <div className="form-group">
                <label className="form-label">
                  <Layers size={13} style={{ display: 'inline', marginRight: '6px' }} />
                  Mall Department
                </label>
                <select
                  className="form-input"
                  value={selectedDeptOption}
                  onChange={(e) => setSelectedDeptOption(e.target.value)}
                >
                  {DEPARTMENT_OPTIONS.map((dept) => (
                    <option key={dept.id} value={dept.name}>
                      {dept.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Custom Department Input if Selected */}
              {(selectedDeptOption === 'Custom' || selectedDeptOption === '+ Custom Department...') && (
                <div className="form-group" style={{ marginTop: '-4px' }}>
                  <label className="form-label" style={{ color: 'var(--accent-gold)' }}>
                    Custom Department Name
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g., Luxury Watches & Jewelry, Artisanal Bakery, Organic Groceries..."
                    value={customDepartment}
                    onChange={(e) => setCustomDepartment(e.target.value)}
                    required
                    autoFocus
                  />
                  <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '4px', display: 'block' }}>
                    This custom department will be displayed in the mall navigation and directory.
                  </span>
                </div>
              )}

              {/* Store Contact Mobile Number */}
              <div className="form-group">
                <label className="form-label">
                  <Phone size={13} style={{ display: 'inline', marginRight: '6px' }} />
                  Store Contact Phone / Mobile Number
                </label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g., +1 (555) 302-8819 or 03001234567"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                />
                <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '4px', display: 'block' }}>
                  Retailer can use this mobile number to log into their store terminal.
                </span>
              </div>

              {/* Email & Initial Password */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div className="form-group">
                  <label className="form-label">
                    <Mail size={13} style={{ display: 'inline', marginRight: '6px' }} />
                    Retailer Manager Email
                  </label>
                  <input
                    type="email"
                    className="form-input"
                    placeholder="manager@novabakery.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">
                    <Lock size={13} style={{ display: 'inline', marginRight: '6px' }} />
                    Temporary Password
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
              </div>

              {/* Store Description */}
              <div className="form-group">
                <label className="form-label">Store Description (Optional)</label>
                <textarea
                  className="form-input"
                  rows={2}
                  placeholder="Brief summary of signature products, brand heritage, or specialties..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
            </div>

            {submitError && (
              <div
                style={{
                  background: 'rgba(244, 63, 94, 0.12)',
                  border: '1px solid rgba(244, 63, 94, 0.3)',
                  color: '#fb7185',
                  padding: '10px 14px',
                  borderRadius: '8px',
                  fontSize: '0.82rem',
                  marginBottom: '12px',
                  lineHeight: 1.45
                }}
              >
                {submitError}
              </div>
            )}

            <div className="modal-footer">
              <button
                type="button"
                className="btn-secondary"
                onClick={handleResetAndClose}
                disabled={isSubmitting}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn-create-shop"
                disabled={isSubmitting}
                style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
              >
                {isSubmitting ? (
                  <>
                    <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true" />
                    <span>Sending Credentials & Provisioning...</span>
                  </>
                ) : (
                  <>
                    <Send size={16} />
                    <span>Provision Store & Send Credentials</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default CreateShopModal;

