export type Day = '월' | '화' | '수' | '목' | '금' | '토'

export type CourseSlot = {
  day: Day
  periods: number[]
  room?: string
}

export type Course = {
  id: number
  area: string
  grade?: number
  code: string
  name: string
  professor: string
  credit: number
  slots: CourseSlot[]
  english?: boolean
  remarks?: string
  sourceMajor?: string
  category?: string
  department?: string
  location?: string
}

export const courses: Course[] = [
  {
    id: 1,
    area: '[계교]자연과학',
    category: '계교',
    department: '컴퓨터공학과',
    code: '13879001',
    name: '파이썬',
    professor: '김창복',
    credit: 3,
    slots: [
      { day: '수', periods: [6, 7] },
      { day: '목', periods: [6] },
    ],
    location: 'AI관-415',
    remarks: '없음',
  },
  {
    id: 2,
    area: '[계교]자연과학',
    category: '계교',
    department: '컴퓨터공학과',
    code: '13879003',
    name: '파이썬',
    professor: '황희정',
    credit: 3,
    slots: [
      { day: '월', periods: [1, 2] },
      { day: '화', periods: [1] },
    ],
    location: 'AI관-303',
    remarks: '없음',
  },
  {
    id: 3,
    area: '[계교]자연과학',
    category: '계교',
    department: '컴퓨터공학과',
    code: '13879005',
    name: '파이썬',
    professor: '이병문',
    credit: 3,
    slots: [
      { day: '월', periods: [6, 7] },
      { day: '목', periods: [9] },
    ],
    location: 'AI관-303',
    remarks: '없음',
  },
  {
    id: 4,
    area: '[계교]자연과학',
    category: '계교',
    department: '컴퓨터공학과',
    code: '14329002',
    name: '선형대수',
    professor: '남궁정일',
    credit: 3,
    slots: [
      { day: '화', periods: [1, 2, 3] },
    ],
    location: 'AI관-408',
    remarks: '없음',
  },
  {
    id: 5,
    area: '[계교]자연과학',
    category: '계교',
    department: '컴퓨터공학과',
    code: '14329005',
    name: '선형대수',
    professor: '안수연',
    credit: 3,
    slots: [
      { day: '목', periods: [7, 8, 9] },
    ],
    location: 'AI관-508',
    remarks: '없음',
  },
  {
    id: 6,
    area: '[계교]자연과학',
    category: '계교',
    department: '컴퓨터공학과',
    code: '14329006',
    name: '선형대수',
    professor: '이경복',
    credit: 3,
    slots: [
      { day: '월', periods: [1, 2, 3] },
    ],
    location: 'AI관-415',
    remarks: '없음',
  },
  {
    id: 7,
    area: '[기초]인성&리더십',
    category: '교선',
    department: '컴퓨터공학과 등 다전공',
    code: '11393015',
    name: '생명과 나눔',
    professor: '김유정',
    credit: 2,
    slots: [{ day: '화', periods: [1, 2] }],
    location: '비전타워-417',
  },
  {
    id: 8,
    area: '[기초]인성&리더십',
    category: '교선',
    department: '다전공 공통',
    code: '12408002',
    name: '가천리더십 (실시간화상강의)',
    professor: '송진구',
    credit: 2,
    slots: [{ day: '월', periods: [1, 2] }],
    location: '화상강의강의실(가상)',
  },
  {
    id: 9,
    area: '[기초]인성&리더십',
    category: '교선',
    department: '다전공 공통',
    code: '14626002',
    name: '논리적 사고 (실시간화상강의)(공학인증)',
    professor: '권기환',
    credit: 2,
    slots: [{ day: '금', periods: [1, 2] }],
    location: '화상강의강의실(가상)',
  },
  {
    id: 10,
    area: '[기초]인성&리더십',
    category: '교선',
    department: '컴퓨터공학과',
    code: '14885015',
    name: '기업가정신',
    professor: '이민섭',
    credit: 2,
    slots: [{ day: '화', periods: [1, 2] }],
    location: 'AI관-100',
  },
  {
    id: 11,
    area: '[기초]AI기초',
    category: '교선',
    department: '컴퓨터공학과',
    code: '15291021',
    name: 'AI 프로그래밍입문 (파이썬)',
    professor: '성보경',
    credit: 2,
    slots: [{ day: '금', periods: [5, 6] }],
    location: '반도체대학-501',
  },
]

export default courses
