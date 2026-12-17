export interface IftQuestionDef {
  id:
    | 'q1'
    | 'q2'
    | 'q3'
    | 'q4'
    | 'q5'
    | 'q6'
    | 'q7'
    | 'q8'
    | 'q9'
    | 'q10'
    | 'q11'
    | 'q12';
  number: number;
  title: string;
  question: string;
  minWords: number;
  maxWords: number;
}

export type IftAnswersMap = Record<IftQuestionDef['id'], string>;

export const EMPTY_IFT_ANSWERS: IftAnswersMap = {
  q1: '',
  q2: '',
  q3: '',
  q4: '',
  q5: '',
  q6: '',
  q7: '',
  q8: '',
  q9: '',
  q10: '',
  q11: '',
  q12: '',
};

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export const IFT_QUESTIONS: IftQuestionDef[] = [
  {
    id: 'q1',
    number: 1,
    title: 'Target User Group',
    question:
      'Describe the person or group you are trying to help. Who are they, and what is their daily struggle related to this problem?',
    minWords: 90,
    maxWords: 120,
  },
  {
    id: 'q2',
    number: 2,
    title: 'Exact Problem',
    question:
      'What exact problem are they facing? When, where, and why does this problem matter? Why is this problem important to solve now?',
    minWords: 90,
    maxWords: 120,
  },
  {
    id: 'q3',
    number: 3,
    title: 'Solution (Simple)',
    question:
      'What is your solution, explained simply as if you are talking to a 10-year-old?',
    minWords: 90,
    maxWords: 120,
  },
  {
    id: 'q4',
    number: 4,
    title: 'Differentiation',
    question:
      'How is your solution different from what already exists or what people currently do to solve this problem?',
    minWords: 90,
    maxWords: 120,
  },
  {
    id: 'q5',
    number: 5,
    title: 'Build Steps',
    question:
      'What are the key steps required to build and test your solution in the real world?',
    minWords: 100,
    maxWords: 140,
  },
  {
    id: 'q6',
    number: 6,
    title: 'Resources Needed',
    question:
      'What resources (skills, tools, money, technology, people) are required, and which of these do you already have?',
    minWords: 100,
    maxWords: 140,
  },
  {
    id: 'q7',
    number: 7,
    title: 'Positive Change',
    question:
      'If your solution succeeds, what positive change will it create for users and society?',
    minWords: 130,
    maxWords: 150,
  },
  {
    id: 'q8',
    number: 8,
    title: 'Challenges',
    question:
      'What challenges or problems could come while building or using this idea? How will you deal with them?',
    minWords: 100,
    maxWords: 140,
  },
  {
    id: 'q9',
    number: 9,
    title: 'Team Fit',
    question:
      'Why do you think that your team is rightly placed to solve this problem than anyone else?',
    minWords: 80,
    maxWords: 110,
  },
  {
    id: 'q10',
    number: 10,
    title: 'Feedback & Learning',
    question:
      'Have you taken any feedback from users on your idea? Describe one situation where your team changed its thinking or improved the idea after feedback or failure.',
    minWords: 80,
    maxWords: 110,
  },
  {
    id: 'q11',
    number: 11,
    title: 'Creative Element',
    question:
      'What is the most creative or unexpected element in your solution, and why did you think of it?',
    minWords: 80,
    maxWords: 110,
  },
  {
    id: 'q12',
    number: 12,
    title: '60-Second Pitch',
    question:
      'If you had 60 seconds to convince someone to try or support your idea, what would you say?',
    minWords: 130,
    maxWords: 150,
  },
];
