import React, { useState, useRef } from 'react';
import { INTERVIEW_TOPICS, LANGUAGES } from '../constants';
import { InterviewTopic, InterviewerVoice, Language } from '../types';
import { MaleIcon, FemaleIcon, VideoCameraIcon, VideoCameraSlashIcon } from './Icons';

interface TopicSelectorProps {
  onStart: (topic: InterviewTopic, voice: InterviewerVoice, video: boolean, language: Language) => void;
}

const feedbacks = [
  { name: "Rahul S.", role: "UPSC Aspirant", text: "This tool helped me crack my mock interviews with confidence. Highly recommended!", rating: 5 },
  { name: "Priya M.", role: "MBA Student", text: "The AI feedback was spot on. It felt like a real interview experience.", rating: 5 },
  { name: "Amit K.", role: "Data Analyst", text: "Loved how I could practice in my preferred language. Great for regional aspirants.", rating: 4 },
  { name: "Sneha D.", role: "MPSC Candidate", text: "Simple to use and very effective. The voice options make it feel natural.", rating: 5 },
];

const slides = [
  {
    title: "Practice Like the Real Thing",
    description: "Sit in front of your computer and experience real interview simulations powered by AI.",
  },
  {
    title: "How to Use AI Guidelines",
    description: "Our AI adapts to your field and gives you smart, personalized feedback to improve.",
    cta: "See the steps",
  },
  {
    title: "3 Simple Steps",
    steps: [
      "Scroll and select the field you want to practice",
      "Scroll down and select your preferred language",
      "Hit start and begin your interview",
    ],
  },
];

const TopicSelector: React.FC<TopicSelectorProps> = ({ onStart }) => {
  const [selectedTopic, setSelectedTopic] = useState<InterviewTopic | null>(null);
  const [selectedVoice, setSelectedVoice] = useState<InterviewerVoice>('female');
  const [videoEnabled, setVideoEnabled] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState<Language>(LANGUAGES[0]);
  const [currentSlide, setCurrentSlide] = useState(0);
  const sliderRef = useRef<HTMLDivElement>(null);

  const goToSlide = (index: number) => {
    setCurrentSlide(index);
    if (sliderRef.current) {
      const card = sliderRef.current.children[index] as HTMLElement;
      if (card) {
        sliderRef.current.scrollTo({ left: card.offsetLeft - 16, behavior: 'smooth' });
      }
    }
  };

  const nextSlide = () => goToSlide(Math.min(currentSlide + 1, slides.length - 1));
  const prevSlide = () => goToSlide(Math.max(currentSlide - 1, 0));

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-white font-sans">
      
      {/* Hero Section */}
      <div className="w-full flex flex-col items-center pt-10 pb-8 px-4 bg-linear-to-b from-teal-50 to-white">
        <h1 className="text-5xl md:text-6xl font-extrabold text-teal-700 tracking-tight text-center">
          Ventro
        </h1>
        <p className="text-sm md:text-base mt-2 text-gray-500 text-center font-medium">
          Your AI-powered interview companion
        </p>

        {/* Free for limited time badge */}
        <div className="flex items-center gap-2 mt-5 px-5 py-2 rounded-full bg-white border border-teal-200 shadow-sm">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 ring-4 ring-emerald-500/20 animate-pulse" />
          <span className="text-teal-700 font-bold text-xs tracking-wider uppercase">Free for a limited time</span>
        </div>
      </div>

      {/* Sliding Cards */}
      <div className="w-full max-w-2xl mb-10 relative px-4">
        <div
          ref={sliderRef}
          className="flex gap-4 overflow-x-auto pb-4 snap-x snap-mandatory scrollbar-hide"
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
        >
          {/* Card 1 */}
          <div className="snap-center shrink-0 w-[85%] md:w-[80%] rounded-2xl overflow-hidden border border-gray-100 bg-white shadow-sm">
            <div className="w-full h-40 md:h-48 flex items-center justify-center bg-linear-to-br from-teal-50 to-teal-100">
              <svg width="180" height="130" viewBox="0 0 180 130" fill="none" xmlns="http://www.w3.org/2000/svg">
                <rect x="30" y="95" width="120" height="6" rx="3" fill="#e5e7eb" />
                <rect x="55" y="25" width="70" height="50" rx="6" fill="#1f2937" />
                <rect x="59" y="29" width="62" height="42" rx="3" fill="#0d9488" />
                <rect x="66" y="37" width="30" height="2.5" rx="1" fill="#ccfbf1" />
                <rect x="66" y="43" width="42" height="2.5" rx="1" fill="#99f6e4" />
                <rect x="66" y="49" width="24" height="2.5" rx="1" fill="#ccfbf1" />
                <rect x="66" y="55" width="36" height="2.5" rx="1" fill="#99f6e4" />
                <rect x="82" y="75" width="16" height="12" rx="2" fill="#d1d5db" />
                <rect x="74" y="85" width="32" height="5" rx="2" fill="#d1d5db" />
                <circle cx="28" cy="52" r="11" fill="#fbbf24" />
                <circle cx="25" cy="49" r="1.2" fill="#1f2937" />
                <circle cx="31" cy="49" r="1.2" fill="#1f2937" />
                <path d="M25 53 Q28 56 31 53" stroke="#1f2937" strokeWidth="1" fill="none" />
                <rect x="18" y="63" width="20" height="26" rx="6" fill="#0d9488" />
                <rect x="38" y="68" width="16" height="4" rx="2" fill="#0f766e" />
                <rect x="60" y="90" width="38" height="5" rx="2" fill="#9ca3af" />
              </svg>
            </div>
            <div className="p-5">
              <h3 className="font-bold text-gray-900">{slides[0].title}</h3>
              <p className="text-sm mt-1 text-gray-500 leading-relaxed">{slides[0].description}</p>
            </div>
          </div>

          {/* Card 2 */}
          <div className="snap-center shrink-0 w-[85%] md:w-[80%] rounded-2xl overflow-hidden flex flex-col justify-between border border-gray-100 bg-white shadow-sm">
            <div className="w-full h-40 md:h-48 flex items-center justify-center bg-linear-to-br from-emerald-50 to-emerald-100">
               <svg width="180" height="130" viewBox="0 0 180 130" fill="none" xmlns="http://www.w3.org/2000/svg">
                <circle cx="90" cy="48" r="28" fill="#0d9488" opacity="0.1" />
                <circle cx="90" cy="48" r="18" fill="#0d9488" opacity="0.2" />
                <text x="90" y="53" textAnchor="middle" fill="#0d9488" fontSize="16" fontWeight="bold">AI</text>
                <circle cx="42" cy="34" r="7" fill="#14b8a6" />
                <text x="42" y="38" textAnchor="middle" fill="white" fontSize="9" fontWeight="bold">1</text>
                <line x1="49" y1="34" x2="72" y2="43" stroke="#14b8a6" strokeWidth="1.5" strokeDasharray="3" />
                <circle cx="138" cy="34" r="7" fill="#14b8a6" />
                <text x="138" y="38" textAnchor="middle" fill="white" fontSize="9" fontWeight="bold">2</text>
                <line x1="131" y1="34" x2="108" y2="43" stroke="#14b8a6" strokeWidth="1.5" strokeDasharray="3" />
                <circle cx="90" cy="95" r="7" fill="#14b8a6" />
                <text x="90" y="99" textAnchor="middle" fill="white" fontSize="9" fontWeight="bold">3</text>
                <line x1="90" y1="66" x2="90" y2="88" stroke="#14b8a6" strokeWidth="1.5" strokeDasharray="3" />
                <text x="42" y="52" textAnchor="middle" fill="#4b5563" fontSize="7">Select</text>
                <text x="138" y="52" textAnchor="middle" fill="#4b5563" fontSize="7">Practice</text>
                <text x="90" y="112" textAnchor="middle" fill="#4b5563" fontSize="7">Improve</text>
              </svg>
            </div>
            <div className="p-5 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-gray-900">{slides[1].title}</h3>
                <p className="text-sm mt-1 text-gray-500 leading-relaxed">{slides[1].description}</p>
              </div>
            </div>
          </div>

          {/* Card 3 */}
          <div className="snap-center shrink-0 w-[85%] md:w-[80%] rounded-2xl overflow-hidden border border-gray-100 bg-white shadow-sm">
            <div className="w-full h-40 md:h-48 flex items-center justify-center bg-linear-to-br from-teal-50 to-cyan-100">
               <svg width="200" height="120" viewBox="0 0 200 120" fill="none" xmlns="http://www.w3.org/2000/svg">
                <rect x="12" y="18" width="48" height="48" rx="12" fill="#0d9488" />
                <text x="36" y="37" textAnchor="middle" fill="white" fontSize="14" fontWeight="bold">1</text>
                <text x="36" y="52" textAnchor="middle" fill="#ccfbf1" fontSize="7">Scroll &amp;</text>
                <text x="36" y="60" textAnchor="middle" fill="#ccfbf1" fontSize="7">Select</text>
                <polygon points="66,42 74,42 70,38 74,42 70,46" fill="#14b8a6" />
                <line x1="60" y1="42" x2="74" y2="42" stroke="#14b8a6" strokeWidth="2" />
                <rect x="78" y="18" width="48" height="48" rx="12" fill="#0f766e" />
                <text x="102" y="37" textAnchor="middle" fill="white" fontSize="14" fontWeight="bold">2</text>
                <text x="102" y="52" textAnchor="middle" fill="#ccfbf1" fontSize="7">Choose</text>
                <text x="102" y="60" textAnchor="middle" fill="#ccfbf1" fontSize="7">Language</text>
                <polygon points="132,42 140,42 136,38 140,42 136,46" fill="#14b8a6" />
                <line x1="126" y1="42" x2="140" y2="42" stroke="#14b8a6" strokeWidth="2" />
                <rect x="144" y="18" width="48" height="48" rx="12" fill="#115e59" />
                <text x="168" y="37" textAnchor="middle" fill="white" fontSize="14" fontWeight="bold">3</text>
                <text x="168" y="52" textAnchor="middle" fill="#ccfbf1" fontSize="7">Start</text>
                <text x="168" y="60" textAnchor="middle" fill="#ccfbf1" fontSize="7">Interview</text>
                <text x="102" y="90" textAnchor="middle" fill="#374151" fontSize="9" fontWeight="600">Follow these 3 simple steps</text>
                <text x="102" y="104" textAnchor="middle" fill="#9ca3af" fontSize="7">to ace your next interview</text>
              </svg>
            </div>
            <div className="p-5">
              <h3 className="font-bold text-gray-900 mb-3">{slides[2].title}</h3>
              <ol className="flex flex-col gap-2">
                {slides[2].steps?.map((step, i) => (
                  <li key={i} className="flex items-start gap-3 text-sm text-gray-600 leading-relaxed">
                    <span className="shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold bg-teal-600 text-white mt-0.5">
                      {i + 1}
                    </span>
                    {step}
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>

        {/* Slider dots */}
        <div className="flex items-center justify-center gap-3 mt-4">
          <button onClick={prevSlide} className={`p-1.5 rounded-full transition-colors ${currentSlide === 0 ? 'text-gray-300' : 'text-teal-600 hover:bg-teal-50'}`} disabled={currentSlide === 0}>
            <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg>
          </button>
          {slides.map((_, i) => (
            <button
              key={i}
              onClick={() => goToSlide(i)}
              className={`rounded-full transition-all duration-300 h-2 ${currentSlide === i ? 'w-6 bg-teal-600' : 'w-2 bg-gray-300'}`}
            />
          ))}
          <button onClick={nextSlide} className={`p-1.5 rounded-full transition-colors ${currentSlide === slides.length - 1 ? 'text-gray-300' : 'text-teal-600 hover:bg-teal-50'}`} disabled={currentSlide === slides.length - 1}>
            <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
          </button>
        </div>
      </div>

      {/* Main Content Areas */}
      <div className="w-full max-w-2xl px-4">

        {/* Topic Selection Grid */}
        <div className="mb-10">
          <h2 className="text-xl font-bold text-gray-900 mb-4">Choose your interview topic</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3 md:gap-4">
            {INTERVIEW_TOPICS.map((topic) => {
              const isSelected = selectedTopic?.id === topic.id;
              return (
                <button
                  key={topic.id}
                  onClick={() => setSelectedTopic(topic)}
                  className={`p-4 rounded-xl border-2 transition-all duration-200 flex flex-col items-center justify-center text-center focus:outline-none focus:ring-4 focus:ring-teal-500/20 aspect-square
                    ${isSelected 
                      ? 'bg-teal-700 border-teal-700 text-white shadow-lg shadow-teal-700/30 -translate-y-1' 
                      : 'bg-white border-gray-100 text-gray-600 hover:border-teal-500 hover:shadow-md'
                    }`}
                >
                  <topic.icon className={`w-10 h-10 mb-3 ${isSelected ? 'text-white' : 'text-teal-600'}`} />
                  <span className="font-bold text-sm md:text-base leading-tight mb-1">{topic.name}</span>
                  <span className={`text-[10px] md:text-xs leading-tight ${isSelected ? 'text-teal-100' : 'text-gray-400'}`}>
                    {topic.description}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {selectedTopic && (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Language Selection */}
            <div className="mb-8">
              <h2 className="text-lg font-bold text-gray-900 mb-3">Choose interview language</h2>
              <div className="relative">
                <select
                  value={selectedLanguage.id}
                  onChange={(e) => {
                    const lang = LANGUAGES.find(l => l.id === e.target.value);
                    if (lang) setSelectedLanguage(lang);
                  }}
                  className="w-full p-4 rounded-xl border border-gray-200 bg-white text-gray-800 font-medium appearance-none focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent shadow-sm"
                >
                  {LANGUAGES.map((lang) => (
                    <option key={lang.id} value={lang.id}>{lang.name}</option>
                  ))}
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-gray-400">
                  <svg className="fill-current h-5 w-5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/></svg>
                </div>
              </div>
            </div>

            {/* Camera & Voice Controls */}
            <div className="grid grid-cols-2 gap-8 mb-10">
              <div>
                <h2 className="text-sm font-bold text-gray-900 mb-3 text-center uppercase tracking-wider">Camera</h2>
                <div className="flex justify-center gap-3">
                  <button
                    onClick={() => setVideoEnabled(true)}
                    className={`p-3 rounded-xl border-2 transition-all duration-200 flex flex-col items-center gap-2 w-24
                      ${videoEnabled ? 'bg-emerald-600 border-emerald-600 text-white shadow-md shadow-emerald-600/20' : 'bg-white border-gray-100 text-gray-500 hover:border-emerald-500'}`}
                  >
                    <VideoCameraIcon className="w-6 h-6"/>
                    <span className="text-xs font-bold">On</span>
                  </button>
                  <button
                    onClick={() => setVideoEnabled(false)}
                    className={`p-3 rounded-xl border-2 transition-all duration-200 flex flex-col items-center gap-2 w-24
                      ${!videoEnabled ? 'bg-red-500 border-red-500 text-white shadow-md shadow-red-500/20' : 'bg-white border-gray-100 text-gray-500 hover:border-red-500'}`}
                  >
                    <VideoCameraSlashIcon className="w-6 h-6"/>
                    <span className="text-xs font-bold">Off</span>
                  </button>
                </div>
              </div>

              <div>
                <h2 className="text-sm font-bold text-gray-900 mb-3 text-center uppercase tracking-wider">Voice</h2>
                <div className="flex justify-center gap-3">
                  <button
                    onClick={() => setSelectedVoice('female')}
                    className={`p-3 rounded-xl border-2 transition-all duration-200 flex flex-col items-center gap-2 w-24
                      ${selectedVoice === 'female' ? 'bg-pink-600 border-pink-600 text-white shadow-md shadow-pink-600/20' : 'bg-white border-gray-100 text-gray-500 hover:border-pink-500'}`}
                  >
                    <FemaleIcon className="w-6 h-6"/>
                    <span className="text-xs font-bold">Female</span>
                  </button>
                  <button
                    onClick={() => setSelectedVoice('male')}
                    className={`p-3 rounded-xl border-2 transition-all duration-200 flex flex-col items-center gap-2 w-24
                      ${selectedVoice === 'male' ? 'bg-blue-600 border-blue-600 text-white shadow-md shadow-blue-600/20' : 'bg-white border-gray-100 text-gray-500 hover:border-blue-500'}`}
                  >
                    <MaleIcon className="w-6 h-6"/>
                    <span className="text-xs font-bold">Male</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Start Button */}
        <div className="mb-14 text-center">
          <button
            onClick={() => selectedTopic && onStart(selectedTopic, selectedVoice, videoEnabled, selectedLanguage)}
            disabled={!selectedTopic}
            className="w-full md:w-auto px-12 py-4 text-lg font-bold rounded-xl transition-all duration-300 transform hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 text-white bg-teal-700 hover:bg-teal-800 shadow-xl shadow-teal-700/20"
          >
            Start Interview Now
          </button>
          {!selectedTopic && (
             <p className="text-sm mt-3 text-gray-400 font-medium animate-pulse">Select a topic above to begin</p>
          )}
        </div>

        {/* Feedbacks Section */}
        <div className="mb-10 w-full">
          <div className="flex items-center justify-center gap-3 mb-6">
            <h2 className="text-xl font-bold text-gray-900">Trusted by Aspirants</h2>
            <span className="text-xs font-bold px-3 py-1 rounded-full bg-teal-50 text-teal-700 border border-teal-200">
              1k+ reviews
            </span>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {feedbacks.map((fb, i) => (
              <div key={i} className="p-5 rounded-2xl bg-gray-50 border border-gray-100 hover:bg-white hover:shadow-md transition-all">
                <div className="flex items-center gap-1 mb-3">
                  {Array.from({ length: fb.rating }).map((_, j) => (
                    <svg key={j} className="w-4 h-4 text-amber-400" fill="currentColor" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"/></svg>
                  ))}
                </div>
                <p className="text-sm text-gray-600 italic mb-4">"{fb.text}"</p>
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold bg-teal-100 text-teal-700">
                    {fb.name.charAt(0)}
                  </div>
                  <div className="flex flex-col">
                    <span className="font-bold text-sm text-gray-900 leading-none">{fb.name}</span>
                    <span className="text-xs text-gray-500 mt-1">{fb.role}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
};

export default TopicSelector;