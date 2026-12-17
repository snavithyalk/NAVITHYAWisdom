import React, { useState } from 'react';
import {
  Check,
  Download,
  FileArchive,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Plus,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { downloadFullProjectZip, downloadStandaloneHtml } from '../utils/downloadHtml';
import { GRADE_LABELS, normalizeGrade } from '../data/curriculum';
import { PaymentRecord, Student, SubjectKey, Teacher } from '../types';
import { GoogleChatPanel, GoogleChatSessionProps } from './GoogleChatPanel';
import { GoogleSignInButton } from './GoogleSignInButton';
import { NanasalaLogo } from './Logo';

interface AdminWorkspaceProps {
  syncStatus: 'syncing' | 'synced' | 'local';
  students: Student[];
  payments: PaymentRecord[];
  chatSession: GoogleChatSessionProps;
  onApprovePayment: (payId: string, status: 'approved' | 'rejected') => void;
  onDeleteStudent: (refNo: string) => void;
  onAddTeacher: (teacher: Teacher) => void;
  onOpenImage: (src: string) => void;
  onLogout: () => void;
}

export const AdminWorkspace: React.FC<AdminWorkspaceProps> = ({
  syncStatus,
  students,
  payments,
  chatSession,
  onApprovePayment,
  onDeleteStudent,
  onAddTeacher,
  onOpenImage,
  onLogout,
}) => {
  const [adminTab, setAdminTab] = useState<'dashboard' | 'chat'>('dashboard');
  const [name, setName] = useState('');
  const [subject, setSubject] = useState<Exclude<SubjectKey, 'FreeGK'>>('Mathematics');
  const [district, setDistrict] = useState('');
  const [qual, setQual] = useState('');
  const [contact, setContact] = useState('');
  const [rating, setRating] = useState('4.9');
  const [confirmDeleteRef, setConfirmDeleteRef] = useState<string | null>(null);
  const [zipping, setZipping] = useState(false);

  const handleDownloadZip = async () => {
    setZipping(true);
    try {
      await downloadFullProjectZip();
    } finally {
      setZipping(false);
    }
  };

  const handleTeacherSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericRating = parseFloat(rating) || 4.8;
    onAddTeacher({
      id: 'T-' + Date.now(),
      name: name.trim(),
      subject,
      district: district.trim(),
      province: 'Sri Lanka',
      qual: qual.trim(),
      contact: contact.trim(),
      rating: numericRating,
      isBest: numericRating >= 4.8,
    });
    setName('');
    setDistrict('');
    setQual('');
    setContact('');
    setRating('4.9');
  };

  const syncLabel =
    syncStatus === 'synced'
      ? 'Firebase Cloud Synced (com-navithya)'
      : syncStatus === 'syncing'
      ? 'Connecting to Firebase Cloud...'
      : 'Local Storage Mode';

  return (
    <div className="min-h-screen bg-slate-50">
      <nav className="sticky top-0 z-40 bg-slate-900 text-white px-4 lg:px-6 py-3 shadow-md">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <NanasalaLogo className="w-10 h-10" />
            <div>
              <h1 className="font-display font-bold text-base">NAVITHYA NANASALA - Admin</h1>
              <small className="text-xs text-amber-300 block">{syncLabel}</small>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAdminTab('dashboard')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                adminTab === 'dashboard'
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-white/10 hover:bg-white/15 text-white'
              }`}
            >
              <LayoutDashboard className="w-4 h-4" />
              Dashboard
            </button>
            <button
              type="button"
              onClick={() => setAdminTab('chat')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                adminTab === 'chat'
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-white/10 hover:bg-white/15 text-white'
              }`}
            >
              <MessageSquare className="w-4 h-4" />
              Google Chat
            </button>
            <button
              type="button"
              onClick={downloadStandaloneHtml}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              Download index.html
            </button>
            <button
              type="button"
              disabled={zipping}
              onClick={handleDownloadZip}
              title="Web Publish ZIP (index.html, app.js, firebase.js, google-services.json, README.md)"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-amber-500 hover:bg-amber-600 text-slate-950 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <FileArchive className="w-4 h-4" />
              {zipping ? 'Creating ZIP...' : 'Download Web ZIP (5 Files)'}
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-red-600 hover:bg-red-700 text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" />
              Logout
            </button>
          </div>
        </div>
      </nav>

      <div className="max-w-6xl mx-auto px-4 pt-6 pb-24 space-y-6">
        {adminTab === 'chat' ? (
          <GoogleChatPanel {...chatSession} />
        ) : (
          <>
            {!chatSession.user && (
              <div className="bg-white border border-amber-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Connect Admin Google Account for Cloud Sync
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Sign in with <strong>snavithya@gmail.com</strong> to sync live Firestore
                    approvals &amp; student records on <code>com-navithya</code>.
                  </p>
                </div>
                <GoogleSignInButton
                  onClick={() => void chatSession.onSignIn()}
                  disabled={chatSession.isLoggingIn}
                />
              </div>
            )}

            {/* Payment Slips Approval */}
            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <h3 className="text-lg font-bold text-slate-900 mb-4">Payment Slips Approval</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs text-slate-600">
                  <th className="py-2.5 px-2.5">Ref No</th>
                  <th className="py-2.5 px-2.5">Student</th>
                  <th className="py-2.5 px-2.5">Parent</th>
                  <th className="py-2.5 px-2.5">Package</th>
                  <th className="py-2.5 px-2.5">Note</th>
                  <th className="py-2.5 px-2.5">Slip</th>
                  <th className="py-2.5 px-2.5">Status</th>
                  <th className="py-2.5 px-2.5">Action</th>
                </tr>
              </thead>
              <tbody>
                {payments.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-4 px-2.5 text-slate-500">
                      Payment Slips නැත.
                    </td>
                  </tr>
                ) : (
                  payments.map((p) => (
                    <tr key={p.id} className="border-b border-slate-100">
                      <td className="py-2.5 px-2.5 font-mono-num">{p.studentRef}</td>
                      <td className="py-2.5 px-2.5 font-semibold">{p.studentName}</td>
                      <td className="py-2.5 px-2.5">{p.parentName || '-'}</td>
                      <td className="py-2.5 px-2.5">{p.pkg}</td>
                      <td className="py-2.5 px-2.5">{p.note}</td>
                      <td className="py-2.5 px-2.5">
                        <img
                          src={p.slipImg}
                          alt="Payment slip"
                          onClick={() => onOpenImage(p.slipImg)}
                          className="w-16 h-11 object-cover rounded border border-slate-300 cursor-pointer"
                        />
                      </td>
                      <td className="py-2.5 px-2.5 text-xs font-bold">
                        {p.status === 'approved' ? (
                          <span className="text-emerald-700">Approved</span>
                        ) : p.status === 'rejected' ? (
                          <span className="text-red-600">Rejected</span>
                        ) : (
                          <span className="text-amber-700">Pending</span>
                        )}
                      </td>
                      <td className="py-2.5 px-2.5">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onApprovePayment(p.id, 'approved')}
                            className="inline-flex items-center gap-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-2.5 py-1.5 rounded-md cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => onApprovePayment(p.id, 'rejected')}
                            className="inline-flex items-center gap-1 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold px-2.5 py-1.5 rounded-md cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                            Reject
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Add Teacher */}
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="text-lg font-bold text-slate-900 mb-4">
            Add Teacher to Sri Lanka Directory
          </h3>
          <form onSubmit={handleTeacherSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Teacher Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Subject
                </label>
                <select
                  value={subject}
                  onChange={(e) =>
                    setSubject(e.target.value as Exclude<SubjectKey, 'FreeGK'>)
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  <option value="Buddhism">බුද්ධ ධර්මය (Buddhism)</option>
                  <option value="Sinhala">සිංහල (Sinhala)</option>
                  <option value="Mathematics">ගණිතය (Mathematics)</option>
                  <option value="Environment">පරිසරය (Environment)</option>
                  <option value="Science">විද්‍යාව (Science)</option>
                  <option value="English">ඉංග්‍රීසි (English)</option>
                  <option value="History">ඉතිහාසය (History)</option>
                  <option value="Geography">භූගෝල විද්‍යාව (Geography)</option>
                  <option value="Civics">පුරවැසි අධ්‍යාපනය (Civics)</option>
                  <option value="ICT">ICT</option>
                  <option value="Health">සෞඛ්‍යය (Health)</option>
                  <option value="Commerce">වාණිජ (Commerce)</option>
                  <option value="General">General Knowledge</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  District
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Galle"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Qualifications
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. B.Sc. (Hons)"
                  value={qual}
                  onChange={(e) => setQual(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Contact / Class Info
                </label>
                <input
                  type="text"
                  required
                  placeholder="Phone / Online Class"
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Rating (1-5)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="1"
                  max="5"
                  required
                  value={rating}
                  onChange={(e) => setRating(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono-num"
                />
              </div>
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-1.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold px-5 py-2.5 rounded-lg text-sm transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Teacher
            </button>
          </form>
        </div>

        {/* Registered Students */}
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="text-lg font-bold text-slate-900 mb-4">
            Registered Students (Delete Available)
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs text-slate-600">
                  <th className="py-2.5 px-2.5">Photo</th>
                  <th className="py-2.5 px-2.5">Ref</th>
                  <th className="py-2.5 px-2.5">Name</th>
                  <th className="py-2.5 px-2.5">Grade</th>
                  <th className="py-2.5 px-2.5">Free GK</th>
                  <th className="py-2.5 px-2.5">Paid MCQ</th>
                  <th className="py-2.5 px-2.5">Final MCQ</th>
                  <th className="py-2.5 px-2.5">Last Subject</th>
                  <th className="py-2.5 px-2.5">Status</th>
                  <th className="py-2.5 px-2.5">Delete</th>
                </tr>
              </thead>
              <tbody>
                {students.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-4 px-2.5 text-slate-500">
                      ලියාපදිංචි සිසුන් කිසිවෙක් නැත.
                    </td>
                  </tr>
                ) : (
                  students.map((s) => (
                    <tr key={s.refNo} className="border-b border-slate-100">
                      <td className="py-2.5 px-2.5">
                        {s.photo ? (
                          <img
                            src={s.photo}
                            alt={s.fullName}
                            className="w-9 h-9 rounded-full object-cover border border-slate-200"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center text-slate-500">
                            <User className="w-4 h-4" />
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-2.5 font-mono-num">{s.refNo}</td>
                      <td className="py-2.5 px-2.5 font-semibold">{s.fullName}</td>
                      <td className="py-2.5 px-2.5">{GRADE_LABELS[normalizeGrade(s.grade)]}</td>
                      <td className="py-2.5 px-2.5 font-mono-num">{s.freeScore || 0}</td>
                      <td className="py-2.5 px-2.5 font-mono-num">{s.paidScore || 0}</td>
                      <td className="py-2.5 px-2.5 font-mono-num">{s.finalMcqScore || 0}</td>
                      <td className="py-2.5 px-2.5 text-xs text-slate-600">
                        {s.lastStoppedSubject || '-'}
                      </td>
                      <td className="py-2.5 px-2.5 text-xs font-bold">
                        {s.subscriptionStatus === 'approved' ? (
                          <span className="text-emerald-700">Active</span>
                        ) : (
                          <span className="text-amber-700">Free</span>
                        )}
                      </td>
                      <td className="py-2.5 px-2.5">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteRef(s.refNo)}
                          className="inline-flex items-center gap-1 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold px-2.5 py-1.5 rounded-md cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
          </>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {confirmDeleteRef && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4"
          onClick={() => setConfirmDeleteRef(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold text-slate-900 mb-2">සිසුවා Delete කිරීම</h3>
            <p className="text-sm text-slate-600 mb-5">
              Ref No: <strong className="font-mono-num">{confirmDeleteRef}</strong> සිසුවා
              සම්පූර්ණයෙන් Delete කිරීමට ඔබට විශ්වාසද?
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDeleteRef(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteStudent(confirmDeleteRef);
                  setConfirmDeleteRef(null);
                }}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-sm font-semibold text-white cursor-pointer"
              >
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
