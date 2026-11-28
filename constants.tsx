
import { InterviewTopic, Language } from './types';
import { MpsIcon, AimLIcon, DataAnalystIcon, ComputerEngIcon, MbaIcon, MechEngIcon } from './components/Icons';
// buttons of mpsc / upsc logics 
export const INTERVIEW_TOPICS: InterviewTopic[] = [
  {
    id: 'upsc',
    name: 'UPSC',
    description: 'Union Public Service Commission roles.',
    icon: MpsIcon,
  },
  {
    id: 'mpsc',
    name: 'MPSC',
    description: 'State Public Service Commission roles.',
    icon: MpsIcon,
  },
  {
    id: 'aiml',
    name: 'AIML',
    description: 'Artificial Intelligence and Machine Learning.',
    icon: AimLIcon,
  },
  {
    id: 'data_analyst',
    name: 'Data Analyst',
    description: 'Roles focused on data interpretation and insights.',
    icon: DataAnalystIcon,
  },
  {
    id: 'computer_eng',
    name: 'Computer Engineering',
    description: 'Software and hardware engineering roles.',
    icon: ComputerEngIcon,
  },
  {
    id: 'mba',
    name: 'MBA',
    description: 'Business, management, and strategy interviews.',
    icon: MbaIcon,
  },
  {
    id: 'mech_eng',
    name: 'Mechanical Engineer',
    description: 'Core mechanical engineering and design roles.',
    icon: MechEngIcon,
  },
];

export const LANGUAGES: Language[] = [
  { id: 'english', name: 'English' },
  { id: 'hindi', name: 'Hindi' },
  { id: 'marathi', name: 'Marathi' },
  { id: 'tamil', name: 'Tamil' },
  { id: 'kannada', name: 'Kannada' },
  { id: 'japanese', name: 'Japanese' },
  { id: 'french', name: 'French' },
  { id: 'german', name: 'German' },
  { id: 'telugu', name: 'Telugu' },
];

export const VOICE_CONFIGS = {
    male: { voiceName: 'Puck' },
    female: { voiceName: 'Kore' },
};
