import React, { useMemo, useRef, useState } from 'react';
import { ArrowLeft, Camera, Check, ThumbsDown, ThumbsUp } from 'lucide-react';
import { GradeCategory, Student } from '../types';
import { resizeImg } from '../services/storage';
import { NanasalaLogo } from './Logo';

interface RegistrationFormProps {
  existingStudents: Student[];
  onBack: () => void;
  onRegisterSuccess: (student: Student) => void;
  onNotify: (msg: string, type?: 'error' | 'success') => void;
}

export const RegistrationForm: React.FC<RegistrationFormProps> = ({
  existingStudents,
  onBack,
  onRegisterSuccess,
  onNotify,
}) => {
  const refNo = useMemo(() => String(Math.floor(10000 + Math.random() * 89999)), []);
  const sigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);

  const [photo, setPhoto] = useState('');
  const [fullName, setFullName] = useState('');
  const [dob, setDob] = useState('');
  const [gender, setGender] = useState<'Male' | 'Female'>('Male');
  const [nationality, setNationality] = useState('Sri Lankan');
  const [contact, setContact] = useState('');
  const [password, setPassword] = useState('');
  const [parentName, setParentName] = useState('');
  const [relationship, setRelationship] = useState('');
  const [parentContact, setParentContact] = useState('');
  const [emergency, setEmergency] = useState('');
  const [school, setSchool] = useState('');
  const [grade, setGrade] = useState<GradeCategory>('6');
  const [gradDate, setGradDate] = useState('');
  const [hearAbout, setHearAbout] = useState('');
  const [interest, setInterest] = useState('');
  const [termsAgreed, setTermsAgreed] = useState<boolean | null>(null);

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const compressed = await resizeImg(file, 300);
      setPhoto(compressed);
    }
  };

  const getSigPos = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    return { x: clientX - rect.left, y: clientY - rect.top };
  };

  const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawingRef.current = true;
    const p = getSigPos(e);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!drawingRef.current) return;
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const p = getSigPos(e);
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#0f172a';
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    drawingRef.current = false;
  };

  const clearSignature = () => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (termsAgreed !== true) {
      onNotify('කරුණාකර කොන්දේසි වලට එකඟ වීමට 👍 ක්ලික් කරන්න.', 'error');
      return;
    }

    const trimmedContact = contact.trim();
    if (existingStudents.some((s) => s.contact.toLowerCase() === trimmedContact.toLowerCase())) {
      onNotify('මෙම Contact/Email එකෙන් දැනටමත් ගිණුමක් ඇත.', 'error');
      return;
    }

    const sigData = sigCanvasRef.current?.toDataURL() || '';
    const newStudent: Student = {
      refNo,
      fullName: fullName.trim(),
      dob,
      gender,
      nationality: nationality.trim(),
      contact: trimmedContact,
      password,
      parentName: parentName.trim(),
      relationship: relationship.trim(),
      parentContact: parentContact.trim(),
      emergency: emergency.trim(),
      school: school.trim(),
      grade,
      gradDate: gradDate.trim(),
      hearAbout: hearAbout.trim(),
      interest: interest.trim(),
      photo,
      signature: sigData,
      freeUsed: 0,
      freeScore: 0,
      paidCount: 0,
      paidScore: 0,
      finalMcqScore: 0,
      finalSubmitted: false,
      seenIds: [],
      seenTexts: [],
      currentQuizWrong: [],
      lastQuizWrong: [],
      lastQuizSummary: null,
      finalWrongReview: [],
      subscriptionStatus: 'none',
      lockedSubject: null,
      completedSubjects: [],
      lastStoppedSubject: `${grade} ශ්‍රේණිය මුල් නොමිලේ විෂය නිර්දේශ ප්‍රශ්න 10`,
      subjectStats: {},
      unlockedGrades: [grade],
      completedGrades: [],
      gradeSubjectMastery: {},
      schoolPaperSubmitted: false,
      schoolPaperScore: 0,
      schoolPaperAnswers: {},
      lastCompletedSubjectKey: null,
      schoolPapersBySubject: {},
      nextSubjectReadyAt: null,
    };

    onRegisterSuccess(newStudent);
  };

  return (
    <section className="pt-24 pb-12 px-4 min-h-screen bg-slate-100">
      <div className="max-w-[850px] mx-auto mb-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 text-sm font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          මුල් පිටුවට
        </button>
      </div>

      <div className="bg-[#fff5d6] border-2 border-[#f0dca0] rounded-lg p-6 md:p-8 max-w-[850px] mx-auto shadow-xl text-slate-900">
        <div className="text-right text-sm font-semibold mb-2 font-mono-num">
          Ref No: <span>{refNo}</span>
        </div>

        <div className="flex flex-wrap justify-between items-start gap-5">
          <div className="flex items-start gap-4">
            <NanasalaLogo className="w-[68px] h-[68px]" />
            <div className="text-sm leading-relaxed">
              <strong className="text-base block">NAVITHYA NANASALA | නවිත්‍යා නැනසල</strong>
              Galle rd, Galle.
              <br />
              ගාළු පාර, ගාල්ල.
              <br />
              <strong>Tel / WhatsApp:</strong> 0719929453
            </div>
          </div>

          <label
            className="w-[150px] h-[150px] bg-[#ff7a00] border-[3px] border-white shadow-md flex flex-col items-center justify-center cursor-pointer overflow-hidden rounded"
            title="Upload Student Photo"
          >
            <input type="file" accept="image/*" className="hidden" onChange={handlePhotoChange} />
            {photo ? (
              <img src={photo} alt="Student preview" className="w-full h-full object-cover" />
            ) : (
              <div className="text-center text-xs font-bold text-slate-950 px-2 flex flex-col items-center gap-2">
                <Camera className="w-8 h-8" />
                <span>Upload Photo</span>
              </div>
            )}
          </label>
        </div>

        <h2 className="text-center text-2xl md:text-3xl font-extrabold my-5">Student Registration Form</h2>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="bg-[#f9a026] text-slate-950 font-bold px-3.5 py-2 my-4 md:w-[78%] rounded-sm">
            • Student Information
          </div>

          <div className="grid grid-cols-1 md:grid-cols-[230px_1fr] items-center gap-2">
            <label className="text-sm font-semibold">Full Name:</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="bg-[#e9e9ea] border border-zinc-300 px-3 py-2 rounded text-sm w-full"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-[230px_1fr] items-center gap-2">
            <label className="text-sm font-semibold">Date of Birth:</label>
            <input
              type="date"
              required
              value={dob}
              onChange={(e) => setDob(e.target.value)}
              className="bg-[#e9e9ea] border border-zinc-300 px-3 py-2 rounded text-sm w-full"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-[230px_1fr] items-center gap-2">
            <label className="text-sm font-semibold">Gender:</label>
            <div className="flex gap-6 text-sm font-medium">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="reg-gender"
                  value="Male"
                  checked={gender === 'Male'}
                  onChange={() => setGender('Male')}
                  required
                />
                Male
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="reg-gender"
                  value="Female"
                  checked={gender === 'Female'}
                  onChange={() => setGender('Female')}
                />
                Female
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-[230px_1fr] items-center gap-2">
            <label className="text-sm font-semibold">Nationality:</label>
            <input
              type="text"
              required
              value={nationality}
              onChange={(e) => setNationality(e.target.value)}
              className="bg-[#e9e9ea] border border-zinc-300 px-3 py-2 rounded text-sm w-full"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-[230px_1fr] items-center gap-2">
            <label className="text-sm font-semibold">Contact Information (Phone/Email):</label>
            <input
              type="text"
              required
              placeholder="Login සඳහා භාවිතා වේ"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              className="bg-[#e9e9ea] border border-zinc-300 px-3 py-2 rounded text-sm w-full"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-[230px_1fr] items-center gap-2">
            <label className="text-sm font-semibold">Password (Login මුරපදය):</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="bg-[#e9e9ea] border border-zinc-300 px-3 py-2 rounded text-sm w-full"
            />
          </div>

          <div className="bg-[#f9a026] text-slate-950 font-bold px-3.5 py-2 my-4 md:w-[78%] rounded-sm">
            • Parent/Guardian Information
          </div>

          <div className="grid grid-cols-1 md:grid-cols-[230px_1fr] items-center gap-2">
            <label className="text-sm font-semibold">Parent/Guardian Name(s):</label>
            <input
              type="text"
              required
              value={parentName}
              onChange={(e) => setParentName(e.target.value)}
              className="bg-[#e9e9ea] border border-zinc-300 px-3 py-2 rounded text-sm w-full"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-[230px_1fr] items-center gap-2">
            <label className="text-sm font-semibold">Relationship to Student:</label>
            <input
              type="text"
              required
              value={relationship}
              onChange={(e) => setRelationship(e.target.value)}
              className="bg-[#e9e9ea] border border-zinc-300 px-3 py-2 rounded text-sm w-full"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-[230px_1fr] items-center gap-2">
            <label className="text-sm font-semibold">Contact Information (Phone, Email):</label>
            <input
              type="text"
              required
              value={parentContact}
              onChange={(e) => setParentContact(e.target.value)}
              className="bg-[#e9e9ea] border border-zinc-300 px-3 py-2 rounded text-sm w-full"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-[230px_1fr] items-center gap-2">
            <label className="text-sm font-semibold">Emergency Contact Information:</label>
            <input
              type="text"
              required
              value={emergency}
              onChange={(e) => setEmergency(e.target.value)}
              className="bg-[#e9e9ea] border border-zinc-300 px-3 py-2 rounded text-sm w-full"
            />
          </div>

          <div className="bg-[#f9a026] text-slate-950 font-bold px-3.5 py-2 my-4 md:w-[78%] rounded-sm">
            • Education Information
          </div>

          <div className="grid grid-cols-1 md:grid-cols-[230px_1fr] items-center gap-2">
            <label className="text-sm font-semibold">School/Institution Name:</label>
            <input
              type="text"
              required
              value={school}
              onChange={(e) => setSchool(e.target.value)}
              className="bg-[#e9e9ea] border border-zinc-300 px-3 py-2 rounded text-sm w-full"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-[230px_1fr] items-center gap-2">
            <label className="text-sm font-semibold">Grade / Class (ශ්‍රේණිය):</label>
            <select
              required
              value={grade}
              onChange={(e) => setGrade(e.target.value as GradeCategory)}
              className="bg-[#e9e9ea] border border-zinc-300 px-3 py-2 rounded text-sm w-full"
            >
              <optgroup label="ප්‍රාථමික අංශය (1 - 5 ශ්‍රේණි · රු. 1,000 / මාසිකව)">
                <option value="1">1 ශ්‍රේණිය (Grade 1)</option>
                <option value="2">2 ශ්‍රේණිය (Grade 2)</option>
                <option value="3">3 ශ්‍රේණිය (Grade 3)</option>
                <option value="4">4 ශ්‍රේණිය (Grade 4)</option>
                <option value="5">5 ශ්‍රේණිය (Grade 5)</option>
              </optgroup>
              <optgroup label="කනිෂ්ඨ ද්විතීයික අංශය (6 - 9 ශ්‍රේණි · රු. 1,500 / මාසිකව)">
                <option value="6">6 ශ්‍රේණිය (Grade 6)</option>
                <option value="7">7 ශ්‍රේණිය (Grade 7)</option>
                <option value="8">8 ශ්‍රේණිය (Grade 8)</option>
                <option value="9">9 ශ්‍රේණිය (Grade 9)</option>
              </optgroup>
              <optgroup label="අ.පො.ස. සා/පෙළ අංශය (10 - 11 ශ්‍රේණි · රු. 2,000 / මාසිකව)">
                <option value="10">10 ශ්‍රේණිය (Grade 10 O/L)</option>
                <option value="11">11 ශ්‍රේණිය (Grade 11 O/L)</option>
              </optgroup>
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-[230px_1fr] items-center gap-2">
            <label className="text-sm font-semibold">Graduation Date (if applicable):</label>
            <input
              type="text"
              value={gradDate}
              onChange={(e) => setGradDate(e.target.value)}
              className="bg-[#e9e9ea] border border-zinc-300 px-3 py-2 rounded text-sm w-full"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-[230px_1fr] items-center gap-2">
            <label className="text-sm font-semibold">How did you hear about us?</label>
            <input
              type="text"
              value={hearAbout}
              onChange={(e) => setHearAbout(e.target.value)}
              className="bg-[#e9e9ea] border border-zinc-300 px-3 py-2 rounded text-sm w-full"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-[230px_1fr] items-center gap-2">
            <label className="text-sm font-semibold">Why are you interested in our program?</label>
            <input
              type="text"
              value={interest}
              onChange={(e) => setInterest(e.target.value)}
              className="bg-[#e9e9ea] border border-zinc-300 px-3 py-2 rounded text-sm w-full"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3.5 pt-4">
            <span className="text-sm font-medium">
              Are you Agree to the terms and conditions of enrollment ?
            </span>
            <button
              type="button"
              onClick={() => setTermsAgreed(true)}
              aria-label="Agree to terms"
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border-2 cursor-pointer transition-colors ${
                termsAgreed === true
                  ? 'border-emerald-600 bg-emerald-100 text-emerald-800 font-bold'
                  : 'border-slate-300 bg-white text-slate-600'
              }`}
            >
              <ThumbsUp className="w-5 h-5" />
              <span className="text-xs">Agree</span>
            </button>
            <button
              type="button"
              onClick={() => setTermsAgreed(false)}
              aria-label="Disagree to terms"
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border-2 cursor-pointer transition-colors ${
                termsAgreed === false
                  ? 'border-red-600 bg-red-100 text-red-800 font-bold'
                  : 'border-slate-300 bg-white text-slate-600'
              }`}
            >
              <ThumbsDown className="w-5 h-5" />
              <span className="text-xs">Disagree</span>
            </button>
          </div>

          <div className="pt-2">
            <label className="block text-sm font-medium mb-2">
              Signature of the student and, if the student is a minor, a parent or guardian:
            </label>
            <canvas
              ref={sigCanvasRef}
              width={280}
              height={85}
              onMouseDown={startDrawing}
              onMouseMove={draw}
              onMouseUp={stopDrawing}
              onMouseLeave={stopDrawing}
              onTouchStart={startDrawing}
              onTouchMove={draw}
              onTouchEnd={stopDrawing}
              className="bg-[#fae29c] border border-dashed border-amber-700 rounded-md cursor-crosshair block touch-none"
            />
            <button
              type="button"
              onClick={clearSignature}
              className="mt-2 px-3 py-1 text-xs font-semibold rounded border border-slate-400 bg-white hover:bg-slate-100 cursor-pointer"
            >
              Clear Signature
            </button>
          </div>

          <div className="pt-5 text-right">
            <button
              type="submit"
              className="inline-flex items-center gap-2 bg-[#f9a026] hover:bg-amber-600 text-slate-950 hover:text-white font-bold px-6 py-3 rounded-lg transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4" />
              Register & Continue
            </button>
          </div>
        </form>
      </div>
    </section>
  );
};
