const BASE_URL = 'https://info.gachon.ac.kr'

const normalizeArray = <T>(value: T | T[] | undefined): T[] => {
  if (!value) return []
  return Array.isArray(value) ? value : [value]
}

const postForm = async <T>(path: string, payload: Record<string, string>): Promise<T> => {
  const res = await fetch(`${BASE_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(payload).toString(),
  })
  if (!res.ok) {
    throw new Error(`Gachon API ${res.status}`)
  }
  const text = await res.text()
  return JSON.parse(text) as T
}

export type CollegeOption = {
  code: string
  name: string
}

export type DepartmentOption = {
  code: string
  name: string
}

export type CourseRow = {
  APP_PEOPLE: number
  TIME: string
  URL: string | null
  HAKSU_NO: string
  PROFNM: string
  LOC_NM: string
  CYBER_YN: string | null
  ISU_NM: string
  PRINT_DPT: string
  TRAILER: string
  AREA_NM: string
  SUBJECT_NM_KOR: string
  SISU: string
  MEMBER_NO: string
}

type OnLoadResponse = {
  cbUnivCD?: Array<{
    DPT_CD: string
    LABEL: string
    VALUE: string
    DPT_VAL?: string
  }>
  yearHakgi?: {
    YEAR: string
    TERM_CD: string
  }
}

type DeptResponse = {
  cbDeptCD?: Array<{
    DPT_CD: string
    UNIV_CD: string
    LABEL: string
    VALUE: string
    DPT_VAL: string
  }>
}

type CourseResponse = {
  MainData?: CourseRow[] | CourseRow
}

export async function fetchInitial(): Promise<{
  year: string
  term: string
  colleges: CollegeOption[]
}> {
  const data = await postForm<OnLoadResponse>('/Ssu1000q/onLoad.do', {})
  return {
    year: data.yearHakgi?.YEAR ?? new Date().getFullYear().toString(),
    term: data.yearHakgi?.TERM_CD ?? '10',
    colleges: normalizeArray(data.cbUnivCD).map((item) => ({
      code: item.VALUE,
      name: item.LABEL,
    })),
  }
}

export async function fetchDepartments(params: {
  year: string
  term: string
  collegeCode: string
  groupType?: '20' | '21'
}): Promise<DepartmentOption[]> {
  const data = await postForm<DeptResponse>('/Ssu1000q/deptList.do', {
    groupType: params.groupType ?? '20',
    searchYear: params.year,
    searchTerm: params.term,
    searchUnivCD: params.collegeCode,
  })

  return normalizeArray(data.cbDeptCD).map((item) => ({
    code: item.VALUE,
    name: item.LABEL,
  }))
}

export async function fetchCourses(params: {
  year: string
  term: string
  collegeCode: string
  deptCode: string
  groupType?: '20' | '21'
  isuCode?: string
  grade?: string
  keyword?: string
}): Promise<CourseRow[]> {
  const data = await postForm<CourseResponse>('/Ssu1000q/mainSearch.do', {
    groupType: params.groupType ?? '20',
    searchYear: params.year,
    searchTerm: params.term,
    searchUnivCD: params.collegeCode,
    searchDeptCD: params.deptCode,
    searchIsuCD: params.isuCode ?? '',
    searchGrade: params.grade ?? '',
    searchSubjectNm: params.keyword ?? '',
  })

  return normalizeArray(data.MainData)
}
