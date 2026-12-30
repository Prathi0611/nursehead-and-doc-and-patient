import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import BrandLogo from '../components/ui/BrandLogo';
import ThemeToggle from '../components/ui/ThemeToggle';
import useReveal from '../hooks/useReveal';
import PublicChatWidget from '../components/ui/PublicChatWidget';
import { apiFetch } from '../api/client';
import './HomePage.css';

const HOSPITAL_ADDRESS =
  'S F No. 642/2, No. 3, G/F, Bharathi Nagar Extension, Vellore, Tamil Nadu 632007';
const HOSPITAL_PHONE = '+91 98431 22597';
const HOSPITAL_EMAIL = 'bccvlr@gmail.com';

const IMG_BUILDING =
  'https://images.unsplash.com/photo-1587351021759-3e566b6af7cc?auto=format&fit=crop&w=1400&q=85';
const IMG_CORRIDOR =
  'https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=1400&q=85';

const SERVICES = [
  { title: 'Outpatient clinics', text: 'Scheduled consultations with doctors across departments.' },
  { title: 'Emergency care', text: 'A triage desk and emergency team ready when care cannot wait.' },
  { title: 'Inpatient wards', text: 'Bed allocation, nursing care and daily follow-up.' },
  { title: 'Laboratory and diagnostics', text: 'Tests and reports that stay linked to your record.' },
  { title: 'Pharmacy', text: 'Medicines and prices shown clearly on every bill.' },
  { title: 'Patient records', text: 'Visits, vitals and reports kept together in one place.' },
  { title: 'Billing support', text: 'Itemised invoices, cash and online payment options.' },
  { title: 'Patient portal', text: 'Book, reschedule and view your records from any device.' },
];

const ABOUT_POINTS = [
  'Doctors and nurses who work from one shared patient record',
  'Bed allocation and ward care tracked every day',
  'Laboratory and diagnostic support linked to your file',
  'Pharmacy prices shown clearly on every bill',
  'Itemised invoices with cash and online payment options',
];

const VISIT_STEPS = [
  { title: 'Create your account', text: 'Register once with your name, email and phone number.' },
  { title: 'Choose your doctor', text: 'Search by name or department and pick a convenient slot.' },
  { title: 'Nursing and consultation', text: 'Vitals are recorded before you meet the doctor.' },
  { title: 'Reports and bills', text: 'Prescriptions, lab reports and invoices stay in your portal.' },
];

// Placeholder slots. Replace with real patient feedback, collected with consent, before presenting.
const TESTIMONIAL_SLOTS = [
  {
    id: 1,
    name: 'Dev Mehta — Cardiology',
    quote: 'My father’s hospital visit was an emotional experience for our whole family. We were anxious and unsure what to expect, but the nursing team welcomed him with patience and respect. The doctor explained the consultation in a way we could all understand, and the staff helped us with the paperwork before we left. My father later told me how much he appreciated being treated with dignity. For our family, that personal attention made a lasting impression.',
  },
  {
    id: 2,
    name: 'Sneha Kulkarni — General Medicine',
    quote: 'I visited BlueChip Healthcare after struggling to balance my health concerns with my responsibilities at home and work. I felt exhausted and unsure where to begin. The online registration made the visit easier to arrange, and the doctor gave me the space to speak openly about my concerns. Instead of rushing through the appointment, the doctor explained the care plan in clear language and answered my questions. I went home feeling that my concerns mattered and that I had a clear path forward.',
  },
  {
    id: 3,
    name: 'Arjun Kapoor — Emergency Care',
    quote: 'Coming to the emergency department was a frightening experience for my entire family. Everything happened so quickly, and we were struggling to understand what was going on. The staff remained calm and attentive, helping me settle in while keeping my family informed about the process. Even small gestures, like checking whether I needed anything and answering my brother’s questions, made a huge difference. I will always remember how supported we felt during those uncertain hours.',
  },
];

function firstNameOf(name) {
  return name.replace(/^Dr\.?\s*/i, '').split(' ')[0].toLowerCase();
}

function initialsOf(name) {
  return name
    .replace(/^Dr\.?\s*/i, '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
}

/** Repeats its children twice so the row scrolls in a seamless loop. */
function Marquee({ children, speed = 40, reverse = false }) {
  return (
    <div className="lp-marquee">
      <div
        className={`lp-track${reverse ? ' lp-track-reverse' : ''}`}
        style={{ '--speed': `${speed}s` }}
      >
        {children}
        {children}
      </div>
    </div>
  );
}

function HomePage() {
  useReveal();
  const [doctors, setDoctors] = useState([]);
  const [doctorsError, setDoctorsError] = useState('');
  const [openDoctorId, setOpenDoctorId] = useState(null);
  const [query, setQuery] = useState('');
  const [department, setDepartment] = useState('All departments');

  useEffect(() => {
    apiFetch('/public/doctors')
      .then((rows) => setDoctors(Array.isArray(rows) ? rows : []))
      .catch(() => setDoctorsError('Doctors could not be loaded right now.'));
  }, []);

  const departments = useMemo(
    () => ['All departments', ...new Set(doctors.map((d) => d.department).filter(Boolean))],
    [doctors]
  );

  const matchingDoctors = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return doctors.filter((doctor) => {
      const matchesDepartment = department === 'All departments' || doctor.department === department;
      const haystack = `${doctor.name} ${doctor.department} ${doctor.specialization || ''}`.toLowerCase();
      return matchesDepartment && haystack.includes(needle);
    });
  }, [doctors, query, department]);

  const doctorCard = (doctor) => {
    const isOpen = openDoctorId === doctor.staff_id;
    return (
      <article key={doctor.staff_id} className="lp-doctor-card">
        <div className="lp-doctor-photo" aria-hidden="true">
          <span>{initialsOf(doctor.name)}</span>
          <img
            src={`/doctors/${firstNameOf(doctor.name)}.jpg`}
            alt=""
            onError={(event) => {
              event.currentTarget.style.display = 'none';
            }}
          />
        </div>
        <h3>{doctor.name}</h3>
        <p className="lp-doctor-title">{doctor.specialization || 'Consultant'}</p>
        <p className="lp-doctor-sub">{doctor.department || 'BlueChip Healthcare'}</p>
        {isOpen && (
          <p className="lp-doctor-more">
            {doctor.name} is part of the {doctor.department || 'BlueChip'} team. Book a consultation to meet them.
          </p>
        )}
        <div className="lp-doctor-actions">
          <Link to={`/register?doctor=${doctor.staff_id}`} className="lp-book-now">
            Book Now
          </Link>
          <button
            type="button"
            className="lp-view"
            onClick={() => setOpenDoctorId(isOpen ? null : doctor.staff_id)}
          >
            {isOpen ? 'Hide profile' : 'View Profile'}
          </button>
        </div>
      </article>
    );
  };

  return (
    <div className="pub">
      <a href="#main-content" className="skip-link">Skip to main content</a>
      <header className="pub-header">
        <div className="pub-header-inner">
          <Link to="/" aria-label="BlueChip Healthcare home">
            <BrandLogo />
          </Link>

          <nav className="pub-nav" aria-label="Main navigation">
            <a href="#about">About</a>
            <a href="#services">Services</a>
            <a href="#doctors">Doctors</a>
            <a href="#visit">Your visit</a>
            <a href="#locate">Locate us</a>
            <a href="#contact">Contact</a>
          </nav>

          <div className="pub-header-actions">
            <ThemeToggle compact />
            <Link className="pub-btn pub-btn-ghost" to="/register">Register</Link>
            <Link className="pub-btn pub-btn-primary" to="/login">Sign in</Link>
          </div>
        </div>
      </header>

      <main id="main-content">
        <section className="lp-hero" id="home">
          <div className="lp-hero-glow" aria-hidden="true" />
          <div className="pub-container lp-hero-grid">
            <div>
              <p className="lp-kicker">Welcome to BlueChip Healthcare · Vellore</p>
              <h1 className="lp-hero-title">
                Care that puts <span>people first.</span>
              </h1>
              <p className="lp-hero-text">
                Experienced doctors, coordinated nursing and clear billing, in one hospital that keeps
                your records in order from the first visit to the last follow-up.
              </p>
              <div className="lp-hero-actions">
                <Link to="/register" className="lp-btn-yellow">Book Now</Link>
                <a href="#doctors" className="lp-btn-outline">Find a doctor</a>
              </div>
              <a className="lp-emergency" href={`tel:${HOSPITAL_PHONE.replace(/\s/g, '')}`}>
                <span className="lp-pulse" aria-hidden="true" />
                Enquiries and emergencies: {HOSPITAL_PHONE}
              </a>
            </div>

            <div className="lp-hero-visual">
              <div className="lp-hero-photo">
                <img src={IMG_BUILDING} alt="BlueChip Healthcare building" />
              </div>
              <div className="lp-float lp-float-1">
                <strong>Emergency care</strong>
                <span>Our triage desk is ready when care cannot wait.</span>
              </div>
              <div className="lp-float lp-float-2">
                <strong>Book in minutes</strong>
                <span>Pick a doctor and a convenient time.</span>
              </div>
            </div>
          </div>
        </section>

        <section className="pub-container lp-about" id="about">
          <div className="lp-about-visual">
            <div className="lp-photo lp-photo-a">
              <img src={IMG_BUILDING} alt="BlueChip Healthcare building" />
            </div>
            <div className="lp-photo lp-photo-b">
              <img src={IMG_CORRIDOR} alt="Bright hospital corridor" />
            </div>
            <div className="lp-badge lp-badge-top">
              <strong>Patient first</strong>
              <span>Care that puts people first</span>
            </div>
            <div className="lp-badge lp-badge-bottom">
              <strong>One record</strong>
              <span>Visits, vitals and reports together</span>
            </div>
            <div className="lp-yellow">
              <strong>Clear billing</strong>
              <span>Itemised invoices you can print</span>
            </div>
          </div>

          <div>
            <p className="pub-eyebrow">About us</p>
            <h2 className="pub-h2">BlueChip Healthcare: care you can follow from start to finish.</h2>
            <p className="pub-about-copy" style={{ marginTop: 16 }}>
              BlueChip Healthcare brings outpatient clinics, inpatient wards, diagnostics and pharmacy
              together under one roof in Vellore. Every visit is recorded in a single patient file, so
              your doctor, nurse and front desk always see the same, up-to-date picture.
            </p>
            <ul className="lp-check">
              {ABOUT_POINTS.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
            <a href="#services" className="pub-btn pub-btn-primary">Read more</a>
          </div>
        </section>

        <section className="pub-container lp-section" id="services" style={{ paddingTop: 0 }}>
          <div data-reveal className="pub-heading reveal">
            <div>
              <p className="pub-eyebrow">Our services</p>
              <h2 className="pub-h2">Everything you need, in one hospital</h2>
            </div>
            <p className="pub-lead">From the first consultation to the final bill, every service is connected.</p>
          </div>
          <div className="lp-grid lp-grid-4">
            {SERVICES.map((service, index) => (
              <article
                key={service.title}
                data-reveal
                className="reveal lp-service"
                style={{ '--d': `${(index % 4) * 90}ms` }}
              >
                <span className="lp-num">{String(index + 1).padStart(2, '0')}</span>
                <h3>{service.title}</h3>
                <p>{service.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="lp-section" id="doctors" style={{ background: 'var(--hms-surface-alt, #f1f5f9)' }}>
          <div className="pub-container lp-center">
            <p className="pub-eyebrow">Our medical team</p>
            <h2 className="pub-h2 lp-title-blue">Our Doctors</h2>
            <p className="pub-lead" style={{ margin: '12px auto 0' }}>
              Choose a doctor and book a consultation in a few clicks.
            </p>
          </div>

          {doctors.length > 0 ? (
            <Marquee speed={45}>{doctors.map(doctorCard)}</Marquee>
          ) : (
            <p className="pub-container lp-note">
              {doctorsError || 'Doctors will appear here once they are added.'}
            </p>
          )}

          <div className="pub-container" style={{ marginTop: 40 }}>
            <div className="pub-directory-tools">
              <input
                className="pub-input"
                type="search"
                placeholder="Search by doctor name or speciality"
                aria-label="Search doctors"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              <select
                className="pub-select"
                aria-label="Filter by department"
                value={department}
                onChange={(event) => setDepartment(event.target.value)}
              >
                {departments.map((option) => (
                  <option key={option} value={option}>{option}</option>
                ))}
              </select>
            </div>

            <div className="lp-grid" style={{ marginTop: 20 }}>
              {matchingDoctors.length === 0 && (
                <div className="pub-empty">No doctors match your search. Try a different name or department.</div>
              )}
              {matchingDoctors.map(doctorCard)}
            </div>
          </div>
        </section>

        <section className="lp-testimonials" id="voices">
          <div className="pub-container lp-center">
            <p className="pub-eyebrow">Patient testimonials</p>
            <h2 className="pub-h2">What our patients say</h2>
          </div>
          <Marquee speed={60} reverse>
            {TESTIMONIAL_SLOTS.map((slot) => (
              <figure key={slot.id} className="lp-story" style={{ margin: 0 }}>
                <div className="lp-story-bg" style={{ backgroundImage: `url(${IMG_CORRIDOR})` }} aria-hidden="true" />
                <span className="lp-story-tag">Template: replace with real feedback</span>
                <div className="lp-story-body">
                  <h3>Patient Testimonials</h3>
                  <blockquote>&ldquo;{slot.quote}&rdquo;</blockquote>
                  <cite>{slot.name}</cite>
                  <a href="#contact" className="lp-story-btn">Read full story</a>
                </div>
              </figure>
            ))}
          </Marquee>
        </section>

        <section className="pub-container lp-section" id="visit">
          <div data-reveal className="pub-heading reveal">
            <div>
              <p className="pub-eyebrow">Your visit</p>
              <h2 className="pub-h2">From registration to follow-up</h2>
            </div>
            <p className="pub-lead">Every step is recorded, so the next person you meet already knows your history.</p>
          </div>

          <div className="pub-steps">
            <div className="pub-steps-track" aria-hidden="true">
              <i className="timeline-line" />
            </div>
            {VISIT_STEPS.map((step, index) => (
              <div
                key={step.title}
                className="pub-step reveal"
                data-reveal
                style={{ '--d': `${index * 130}ms` }}
              >
                <div className="pub-step-dot">{index + 1}</div>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="pub-container lp-section" id="locate" style={{ paddingTop: 0 }}>
          <div data-reveal className="pub-heading reveal">
            <div>
              <p className="pub-eyebrow">Locate us</p>
              <h2 className="pub-h2">Visit BlueChip Healthcare</h2>
            </div>
            <p className="pub-lead">Find us in Vellore and reach the front desk by phone or email.</p>
          </div>

          <div className="lp-locate">
            <div className="lp-locate-info">
              <div className="lp-info-row">
                <strong>Address</strong>
                <span>{HOSPITAL_ADDRESS}</span>
              </div>
              <div className="lp-info-row">
                <strong>Phone</strong>
                <a href={`tel:${HOSPITAL_PHONE.replace(/\s/g, '')}`}>{HOSPITAL_PHONE}</a>
              </div>
              <div className="lp-info-row">
                <strong>Email</strong>
                <a href={`mailto:${HOSPITAL_EMAIL}`}>{HOSPITAL_EMAIL}</a>
              </div>
              <a
                className="pub-btn pub-btn-primary"
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(HOSPITAL_ADDRESS)}`}
                target="_blank"
                rel="noreferrer"
              >
                Open in Google Maps
              </a>
            </div>

            <div className="lp-map">
              <iframe
                title="BlueChip Healthcare location on map"
                src={`https://www.google.com/maps?q=${encodeURIComponent(HOSPITAL_ADDRESS)}&output=embed`}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          </div>
        </section>

        <section className="pub-cta">
          <div className="pub-container pub-cta-inner">
            <div>
              <h2>Take the next step towards better health.</h2>
              <p>Create a patient account or sign in to book, reschedule and view your records.</p>
            </div>
            <div className="pub-header-actions">
              <Link to="/register" className="pub-btn pub-btn-light">Create account</Link>
              <Link to="/login" className="pub-btn pub-btn-outline-light">Sign in</Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="pub-footer" id="contact">
        <div className="pub-container pub-footer-grid">
          <div>
            <Link to="/" aria-label="BlueChip Healthcare home">
              <BrandLogo variant="onDark" />
            </Link>
            <p>Care that puts people first.</p>
          </div>
          <div>
            <h3>Explore</h3>
            <a href="#about">About us</a>
            <a href="#services">Services</a>
            <a href="#doctors">Our doctors</a>
            <a href="#locate">Locate us</a>
          </div>
          <div>
            <h3>Patient services</h3>
            <Link to="/register">Create account</Link>
            <Link to="/login">Patient portal</Link>
            <Link to="/login">Staff portal</Link>
          </div>
          <div>
            <h3>Contact</h3>
            <span>{HOSPITAL_ADDRESS}</span>
            <span>{HOSPITAL_PHONE}</span>
            <span>{HOSPITAL_EMAIL}</span>
          </div>
        </div>
        <div className="pub-footer-copy">
          © {new Date().getFullYear()} BlueChip Healthcare · Hospital Management System
        </div>
      </footer>

      <PublicChatWidget />
    </div>
  );
}

export default HomePage;