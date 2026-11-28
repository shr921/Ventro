import React, { useState, useCallback, useEffect } from 'react';
import { AppState, InterviewTopic, InterviewerVoice, TranscriptEntry, AnalysisResult, Language, CapturedFrame } from './types';
import TopicSelector from './components/TopicSelector';
import InterviewScreen from './components/InterviewScreen';
import UPSCInterviewScreen from './components/UPSCInterviewScreen';
import DAFFormScreen, { DAFData } from './components/DAFFormScreen';
import AnalysisScreen from './components/AnalysisScreen';
import { getInterviewAnalysis } from './services/geminiService';
import LoginModal from './components/Loginmodal';
import ProfilePage, { ProfileData } from './components/Profilepage';
import { supabase } from './supabase';

type AppUser = {
  id: string;
  email: string;
  displayName: string;
};

const isUPSCMPSC = (topicName: string): boolean => {
  const keywords = ['upsc', 'mpsc', 'ias', 'ips', 'ifs', 'irs', 'civil service', 'civil services', 'psc'];
  return keywords.some(k => topicName.toLowerCase().includes(k));
};

const isUPSC = (topicName: string): boolean => {
  const keywords = ['upsc', 'ias', 'ips', 'ifs', 'irs', 'civil service', 'civil services'];
  return keywords.some(k => topicName.toLowerCase().includes(k));
};

const isMPSC = (topicName: string): boolean => topicName.toLowerCase().includes('mpsc');

type ExtendedAppState = AppState | 'daf_form';

const ProfileButton: React.FC<{
  user: AppUser | null;
  isDark: boolean;
  onLoginClick: () => void;
  onProfileClick: () => void;
  onLogoutClick: () => void;
}> = ({ user, isDark, onLoginClick, onProfileClick, onLogoutClick }) => {
  const base = isDark
    ? 'bg-white/10 hover:bg-white/20 text-white border border-white/20'
    : 'bg-slate-900 hover:bg-slate-700 text-white border border-slate-900';

  if (!user) {
    return (
      <button
        onClick={onLoginClick}
        className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-200 shadow-md ${base}`}
      >
        Sign In
      </button>
    );
  }

  const initials = (user.displayName || user.email || '?')
    .split(' ')
    .map(w => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={onProfileClick}
        className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-semibold transition-all duration-200 shadow-md ${base}`}
      >
        <span className="w-6 h-6 rounded-full bg-indigo-500 flex items-center justify-center text-xs font-bold text-white">
          {initials}
        </span>
        <span className="max-w-[120px] truncate hidden sm:block">
          {user.displayName || user.email}
        </span>
      </button>

      <button
        onClick={onLogoutClick}
        className="px-3 py-1.5 rounded-lg text-sm font-semibold bg-red-500 hover:bg-red-600 text-white shadow-md"
      >
        Logout
      </button>
    </div>
  );
};

const App: React.FC = () => {
  const [appState, setAppState] = useState<ExtendedAppState>('idle');
  const [selectedTopic, setSelectedTopic] = useState<InterviewTopic | null>(null);
  const [interviewerVoice, setInterviewerVoice] = useState<InterviewerVoice>('female');
  const [videoEnabled, setVideoEnabled] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState<Language | null>(null);
  const [dafData, setDafData] = useState<DAFData | null>(null);
  const [fullTranscript, setFullTranscript] = useState<TranscriptEntry[]>([]);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [currentUser, setCurrentUser] = useState<AppUser | null>(null);
  const [userProfile, setUserProfile] = useState<ProfileData | null>(null);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [showProfilePage, setShowProfilePage] = useState(false);

  // ---- Supabase Auth listener ----
  useEffect(() => {
    let mounted = true;

    const loadSession = async () => {
      const { data, error } = await supabase.auth.getSession();
      if (error) {
        console.error('getSession error:', error.message);
        return;
      }
      const user = data.session?.user;
      if (!mounted) return;

      if (user) {
        setCurrentUser({
          id: user.id,
          email: user.email ?? '',
          displayName: (user.user_metadata?.display_name as string) ?? (user.email ?? 'User'),
        });
      } else {
        setCurrentUser(null);
      }
    };

    loadSession();

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user;
      if (user) {
        setCurrentUser({
          id: user.id,
          email: user.email ?? '',
          displayName: (user.user_metadata?.display_name as string) ?? (user.email ?? 'User'),
        });
      } else {
        setCurrentUser(null);
        setUserProfile(null);
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  // ---- Load profile from Supabase when user changes ----
  useEffect(() => {
    const loadProfile = async () => {
      if (!currentUser) return;

      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', currentUser.id)
        .single();

      if (error) {
        // no row found is okay for first-time user
        if (error.code !== 'PGRST116') {
          console.error('Profile load error:', error.message);
        }
        return;
      }

      const mapped: ProfileData = {
        displayName: data.display_name ?? '',
        email: data.email ?? currentUser.email ?? '',
        phone: data.phone ?? '',
        city: data.city ?? '',
        selectedInterviewTypes: data.selected_interview_types ?? [],
        upscDaf: data.upsc_daf ?? null,
        mpscDaf: data.mpsc_daf ?? null,
      };
      setUserProfile(mapped);
    };

    loadProfile();
  }, [currentUser]);

  const handleAuthSuccess = () => {
    setShowLoginModal(false);
    // Auth state listener will auto-update user
  };

  const handleLogout = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      alert('Logout failed: ' + error.message);
      return;
    }
    setShowProfilePage(false);
  };

  // ---- Save profile to Supabase ----
  const handleProfileSave = async (profile: ProfileData) => {
    if (!currentUser) {
      alert('Please login first.');
      return;
    }

    const payload = {
      id: currentUser.id,
      display_name: profile.displayName ?? '',
      email: profile.email ?? currentUser.email ?? '',
      phone: profile.phone ?? '',
      city: profile.city ?? '',
      selected_interview_types: profile.selectedInterviewTypes ?? [],
      upsc_daf: profile.upscDaf ?? null,
      mpsc_daf: profile.mpscDaf ?? null,
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase.from('profiles').upsert(payload, { onConflict: 'id' });

    if (error) {
      alert('Profile save failed: ' + error.message);
      return;
    }

    setUserProfile(profile);
    alert('Profile saved successfully.');
  };

  const getSavedDafForTopic = (topic: InterviewTopic): DAFData | null => {
    if (!userProfile) return null;
    if (isUPSC(topic.name) && userProfile.upscDaf) return userProfile.upscDaf;
    if (isMPSC(topic.name) && userProfile.mpscDaf) return userProfile.mpscDaf;
    return null;
  };

  const handleStart = (topic: InterviewTopic, voice: InterviewerVoice, video: boolean, language: Language) => {
    setSelectedTopic(topic);
    setInterviewerVoice(voice);
    setVideoEnabled(video);
    setSelectedLanguage(language);
    setFullTranscript([]);
    setAnalysisResult(null);
    setError(null);

    if (isUPSCMPSC(topic.name)) {
      const savedDaf = getSavedDafForTopic(topic);
      if (savedDaf) {
        setDafData(savedDaf);
        setAppState('in_progress');
      } else {
        setAppState('daf_form');
      }
    } else {
      setAppState('in_progress');
    }
  };

  const handleDAFSubmit = (data: DAFData) => {
    setDafData(data);

    if (currentUser && selectedTopic) {
      const updated: ProfileData = {
        displayName: userProfile?.displayName ?? currentUser.displayName ?? '',
        email: userProfile?.email ?? currentUser.email ?? '',
        phone: userProfile?.phone ?? '',
        city: userProfile?.city ?? '',
        selectedInterviewTypes: userProfile?.selectedInterviewTypes ?? [],
        upscDaf: isUPSC(selectedTopic.name) ? data : (userProfile?.upscDaf ?? null),
        mpscDaf: isMPSC(selectedTopic.name) ? data : (userProfile?.mpscDaf ?? null),
      };

      setUserProfile(updated);
      handleProfileSave(updated); // auto-save daf into profiles table
    }

    setAppState('in_progress');
  };

  const handleDAFBack = () => setAppState('idle');

  const handleInterviewEnd = useCallback(async (transcript: TranscriptEntry[], frames: CapturedFrame[] = []) => {
    setAppState('analyzing');
    setFullTranscript(transcript);

    if (!selectedTopic || !selectedLanguage) {
      setError('Interview topic or language was not selected. Cannot perform analysis.');
      setAppState('finished');
      return;
    }

    try {
      const result = await getInterviewAnalysis(selectedTopic.name, transcript, videoEnabled, selectedLanguage.name, frames);
      setAnalysisResult(result);
    } catch (e) {
      console.error('Error getting interview analysis:', e);
      const message = e instanceof Error ? e.message : 'An unexpected error occurred.';
      setError(message);
    } finally {
      setAppState('finished');
    }
  }, [selectedTopic, videoEnabled, selectedLanguage]);

  const handleRestart = () => {
    setAppState('idle');
    setSelectedTopic(null);
    setVideoEnabled(false);
    setSelectedLanguage(null);
    setDafData(null);
    setFullTranscript([]);
    setAnalysisResult(null);
    setError(null);
  };

  const renderContent = () => {
    switch (appState) {
      case 'daf_form':
        return selectedTopic && selectedLanguage ? (
          <DAFFormScreen topic={selectedTopic} language={selectedLanguage} onSubmit={handleDAFSubmit} onBack={handleDAFBack} />
        ) : null;

      case 'in_progress':
        if (!selectedTopic || !selectedLanguage) return null;

        if (isUPSCMPSC(selectedTopic.name) && dafData) {
          return (
            <UPSCInterviewScreen
              topic={selectedTopic}
              voice={interviewerVoice}
              videoEnabled={videoEnabled}
              language={selectedLanguage}
              dafData={dafData}
              onInterviewEnd={handleInterviewEnd}
            />
          );
        }

        return (
          <InterviewScreen
            topic={selectedTopic}
            voice={interviewerVoice}
            videoEnabled={videoEnabled}
            language={selectedLanguage}
            onInterviewEnd={handleInterviewEnd}
          />
        );

      case 'analyzing':
      case 'finished':
        return (
          <AnalysisScreen
            isLoading={appState === 'analyzing'}
            analysis={analysisResult}
            error={error}
            onRestart={handleRestart}
          />
        );

      case 'idle':
      default:
        return <TopicSelector onStart={handleStart} />;
    }
  };

  const isDarkScreen = appState !== 'idle';

  return (
    <div
      className={`min-h-screen flex flex-col font-sans transition-colors duration-300 ${
        isDarkScreen
          ? 'bg-gray-900 text-gray-100 items-center justify-center p-4'
          : 'bg-white text-slate-900'
      }`}
    >
      {appState === 'idle' && (
        <div className="fixed top-4 right-4 z-50 flex items-center gap-3">
          <ProfileButton
            user={currentUser}
            isDark={isDarkScreen}
            onLoginClick={() => setShowLoginModal(true)}
            onProfileClick={() => setShowProfilePage(true)}
            onLogoutClick={handleLogout}
          />
        </div>
      )}

      {showLoginModal && (
        <LoginModal
          onClose={() => setShowLoginModal(false)}
          onAuthSuccess={handleAuthSuccess}
        />
      )}

      {showProfilePage && currentUser && (
        <ProfilePage
          user={currentUser}
          onClose={() => setShowProfilePage(false)}
          onProfileSave={handleProfileSave}
          initialProfile={userProfile}
        />
      )}

      <div className={`w-full ${isDarkScreen ? 'max-w-4xl mx-auto' : ''}`}>
        {renderContent()}
      </div>
    </div>
  );
};

export default App;
/* This is the main App component — it manages the entire app flow through 4 states:

idle → Show topic selector (home screen)
in_progress → Show interview screen
analyzing → Fetching AI analysis
finished → Show results/analysis screen */