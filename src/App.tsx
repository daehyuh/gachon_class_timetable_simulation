import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { Analytics } from '@vercel/analytics/react'
import html2canvas from 'html2canvas'
import {
  fetchCourses,
  fetchDepartments,
  fetchInitial,
  type CollegeOption,
  type CourseRow,
  type DepartmentOption,
} from './api/gachon'
import baseCourses, { type Course, type Day } from './data/courses'
import './App.css'

const dayOrder: Day[] = ['월', '화', '수', '목', '금', '토']

const formatTime = (minutes: number) => {
  const hour = Math.floor(minutes / 60)
  const min = minutes % 60
  const pad = (value: number) => value.toString().padStart(2, '0')
  return `${pad(hour)}:${pad(min)}`
}

const periods = Array.from({ length: 14 }, (_, index) => {
  const num = index + 1
  const start = 9 * 60 + index * 60
  return { num, time: `${formatTime(start)}~${formatTime(start + 60)}` }
})

type SavedPlan = {
  id: string
  name: string
  selectedIds: number[]
  createdAt: number
}

const STORAGE_KEY = 'saved-timetables'

const formatSlots = (course: Course) => {
  const chunks = course.slots.map((slot) => `${slot.day} ${slot.periods.join('·')}`)
  return chunks.join(', ')
}

const overlapsCourse = (target: Course, others: Course[]) =>
  others.some(
    (other) =>
      other.id !== target.id &&
      other.slots.some((otherSlot) =>
        target.slots.some(
          (slot) =>
            slot.day === otherSlot.day &&
            slot.periods.some((period) => otherSlot.periods.includes(period))
        )
      )
  )

function App() {
  const [dayFilter, setDayFilter] = useState<Day | 'all'>('all')
  const [isuFilter, setIsuFilter] = useState<'all' | string>('all')
  const [search, setSearch] = useState('')
  const [selectedIds, setSelectedIds] = useState<number[]>([])

  const [year, setYear] = useState('2026')
  const [term, setTerm] = useState<'10' | '11' | '20' | '21'>('10')
  const [groupType, setGroupType] = useState<'20' | '21'>('20')
  const [colleges, setColleges] = useState<CollegeOption[]>([])
  const [departments, setDepartments] = useState<DepartmentOption[]>([])
  const [selectedCollege, setSelectedCollege] = useState('')
  const [selectedDept, setSelectedDept] = useState('')
  const [liveCourses, setLiveCourses] = useState<CourseRow[]>([])
  const [liveDept, setLiveDept] = useState('')
  const [apiCourses, setApiCourses] = useState<Course[]>([])
  const [loadingColleges, setLoadingColleges] = useState(false)
  const [loadingDepartments, setLoadingDepartments] = useState(false)
  const [loadingCourses, setLoadingCourses] = useState(false)
  const [apiError, setApiError] = useState<string | null>(null)

  const [savedPlans, setSavedPlans] = useState<SavedPlan[]>([])
  const [planName, setPlanName] = useState('')
  const [exporting, setExporting] = useState(false)
  const [saveModal, setSaveModal] = useState(false)
  const [exploreCollapsed, setExploreCollapsed] = useState(false)
  const [repoDescription] = useState('가천대 강좌 데이터를 이용한 비공식 시간표 시뮬레이터')

  const apiCourseIdRef = useRef(100000)
  const timetableRef = useRef<HTMLDivElement>(null)
  const timetableGridRef = useRef<HTMLDivElement>(null)

  const allCourses = useMemo(() => (apiCourses.length ? apiCourses : baseCourses), [apiCourses])

  const displayCourses = useMemo(() => {
    if (!apiCourses.length) return allCourses
    return apiCourses.filter(
      (course) => !course.sourceMajor || course.sourceMajor === selectedDept
    )
  }, [allCourses, apiCourses, selectedDept])

  const selectedCourses = useMemo(
    () => allCourses.filter((course) => selectedIds.includes(course.id)),
    [allCourses, selectedIds]
  )

  const availableIsuTypes = useMemo(() => {
    const set = new Set<string>()
    displayCourses.forEach((course) => {
      if (course.category) set.add(course.category)
    })
    return Array.from(set)
  }, [displayCourses])

  const filteredCourses = useMemo(() => {
    const termText = search.trim().toLowerCase()
    return displayCourses.filter((course) => {
      const byDay = dayFilter === 'all' || course.slots.some((slot) => slot.day === dayFilter)
      const byIsu = isuFilter === 'all' || course.category === isuFilter
      const byTerm =
        termText.length === 0 ||
        [course.name, course.professor, course.code, course.department || '', course.area || ''].some(
          (value) => value.toLowerCase().includes(termText)
        )
      return byDay && byIsu && byTerm
    })
  }, [dayFilter, displayCourses, isuFilter, search])

  const timetable = useMemo(() => {
    const grid: Record<Day, Record<number, Course[]>> = {
      월: {},
      화: {},
      수: {},
      목: {},
      금: {},
      토: {},
    }
    const conflicts = new Set<number>()

    selectedCourses.forEach((course) => {
      course.slots.forEach((slot) => {
        slot.periods.forEach((period) => {
          const bucket = grid[slot.day][period] ?? []
          bucket.push(course)
          grid[slot.day][period] = bucket
        })
      })
    })

    Object.values(grid).forEach((dayMap) => {
      Object.values(dayMap).forEach((bucket) => {
        if (bucket.length > 1) {
          bucket.forEach((course) => conflicts.add(course.id))
        }
      })
    })

    return { grid, conflicts }
  }, [selectedCourses])

  const totalCredits = selectedCourses.reduce((sum, course) => sum + course.credit, 0)
  const maxPeriod = periods.length

  const toggleCourse = (course: Course) => {
    setSelectedIds((prev) =>
      prev.includes(course.id) ? prev.filter((id) => id !== course.id) : [...prev, course.id]
    )
  }

  const conflictWithSelection = (course: Course) => {
    if (selectedIds.includes(course.id)) {
      return timetable.conflicts.has(course.id)
    }
    return overlapsCourse(course, selectedCourses)
  }

  const loadInitial = async () => {
    setLoadingColleges(true)
    setApiError(null)
    try {
      const data = await fetchInitial()
      setYear((prev) => prev || data.year)
      setTerm((prev) => prev || (data.term as typeof term) || '10')
      setColleges(data.colleges)
      setSelectedCollege((prev) => (prev || data.colleges[0]?.code || ''))
    } catch (error) {
      setApiError((error as Error).message || '초기 정보를 불러오지 못했습니다.')
    } finally {
      setLoadingColleges(false)
    }
  }

  const loadDepartments = async () => {
    if (!selectedCollege) {
      setDepartments([])
      setSelectedDept('')
      return
    }

    setLoadingDepartments(true)
    setApiError(null)
    try {
      const list = await fetchDepartments({ year, term, collegeCode: selectedCollege, groupType })
      setDepartments(list)
      const hasCurrent = selectedDept && list.some((item) => item.code === selectedDept)
      const next = hasCurrent ? selectedDept : list[0]?.code ?? ''
      setSelectedDept(next)
    } catch (error) {
      setApiError((error as Error).message || '학과를 불러오지 못했습니다.')
      setDepartments([])
    } finally {
      setLoadingDepartments(false)
    }
  }

  const loadCourses = async () => {
    if (!selectedCollege || !selectedDept) {
      setApiError('단과대와 학과를 선택해주세요.')
      return
    }
    setLoadingCourses(true)
    setApiError(null)
    try {
      const list = await fetchCourses({
        year,
        term,
        collegeCode: selectedCollege,
        deptCode: selectedDept,
        groupType,
      })
      setLiveDept(selectedDept)
      setLiveCourses(list)
      if (list.length === 0) {
        setApiError('조회된 강좌가 없습니다.')
      }
    } catch (error) {
      setApiError((error as Error).message || '강좌를 불러오지 못했습니다.')
      setLiveCourses([])
    } finally {
      setLoadingCourses(false)
    }
  }

  useEffect(() => {
    loadInitial()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    loadDepartments()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCollege, year, term, groupType])

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) return
      const parsed = JSON.parse(raw) as SavedPlan[]
      setSavedPlans(parsed)
    } catch (error) {
      console.error('Failed to load saved plans', error)
    }
  }, [])

  const persistPlans = (plans: SavedPlan[]) => {
    setSavedPlans(plans)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(plans))
  }

  const saveCurrentPlan = () => {
    const name =
      planName.trim().length > 0 ? planName.trim() : `시간표 ${savedPlans.length + 1}`
    const next: SavedPlan = {
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
      name,
      selectedIds,
      createdAt: Date.now(),
    }
    persistPlans([next, ...savedPlans])
    setSaveModal(false)
    setPlanName('')
  }

  const loadPlan = (plan: SavedPlan) => {
    setSelectedIds(plan.selectedIds)
  }

  const deletePlan = (plan: SavedPlan) => {
    const filtered = savedPlans.filter((item) => item.id !== plan.id)
    persistPlans(filtered)
  }

  const exportTimetable = async () => {
    const target = timetableGridRef.current ?? timetableRef.current
    if (!target || exporting) return
    setExporting(true)
    try {
      const el = target
      const rect = el.getBoundingClientRect()
      const prevWidth = el.style.width
      const prevHeight = el.style.height
      const width = Math.max(rect.width, el.scrollWidth, el.clientWidth, 1200)
      const height = Math.ceil(rect.height)
      el.style.width = `${width}px`
      el.style.height = `${height}px`
      const canvas = await html2canvas(el, {
        backgroundColor: '#050914',
        scale: 3,
        width,
        height,
        windowWidth: width,
        windowHeight: height,
        scrollX: 0,
        scrollY: 0,
      })
      el.style.width = prevWidth
      el.style.height = prevHeight
      const url = canvas.toDataURL('image/png')
      const link = document.createElement('a')
      link.href = url
      link.download = `timetable-${Date.now()}.png`
      link.click()
    } catch (error) {
      console.error('Export failed', error)
    } finally {
      setExporting(false)
    }
  }

  const parseSlots = (text: string): Course['slots'] => {
    const clean = text.replace(/\s+/g, '')
    const tokens = clean.split(/[,]/).filter(Boolean)
    const buckets: Record<Day, number[]> = { 월: [], 화: [], 수: [], 목: [], 금: [], 토: [] }
    tokens.forEach((token) => {
      const day = token[0] as Day
      const num = Number(token.slice(1))
      if (!Number.isNaN(num) && buckets[day]) {
        buckets[day].push(num)
      }
    })

    return (Object.keys(buckets) as Day[])
      .map((day) => ({ day, periods: buckets[day].sort((a, b) => a - b) }))
      .filter((slot) => slot.periods.length > 0)
  }

  const parseCredit = (value: string) => {
    const match = value?.match(/^(\d+)/)
    return match ? Number(match[1]) : 0
  }

  useEffect(() => {
    if (liveCourses.length === 0) return

    setApiCourses((prev) => {
      const existingByCode = new Map(prev.map((course) => [course.code, course]))
      const updated = [...prev]

      liveCourses.forEach((item) => {
        const existing = existingByCode.get(item.HAKSU_NO)
        const course: Course = {
          id: existing?.id ?? apiCourseIdRef.current++,
          area: item.AREA_NM?.trim() ?? '',
          category: item.ISU_NM?.trim(),
          department: item.PRINT_DPT?.trim(),
          code: item.HAKSU_NO,
          name: (item.SUBJECT_NM_KOR || '-').trim(),
          professor: (item.PROFNM || '미배정').trim(),
          credit: parseCredit(item.SISU),
          slots: parseSlots(item.TIME || ''),
          english: false,
          remarks: item.TRAILER,
          sourceMajor: liveDept || selectedDept,
          location: item.LOC_NM || '',
        }

        if (existing) {
          const index = updated.findIndex((value) => value.code === item.HAKSU_NO)
          if (index >= 0) {
            updated[index] = course
          }
        } else {
          updated.push(course)
        }

        existingByCode.set(item.HAKSU_NO, course)
      })

      return updated
    })
  }, [liveCourses, liveDept, selectedDept])

  return (
    <div className="page">
      <header className="page-header">
        <div className="title-row">
          <img className="site-logo" src="/logo.png" alt="가천대 시간표 시뮬레이션 로고" />
          <div>
            <h1>가천대 시간표 시뮬레이션</h1>
            <p className="repo-description">{repoDescription}</p>
          </div>
        </div>
      </header>

      <section className="panel live-panel">
        <div className="live-grid">
          <div className="controls-card">
            <div className="controls-head">
              <div>
                <p className="subtle">실시간 조회</p>
                <h2>가천대 강좌 선택</h2>
                <p className="tiny-note">
                  시간표 데이터 출처 :{' '}
                  <a
                    className="inline-link"
                    href="https://info.gachon.ac.kr/ssu/showTimetable.do"
                    target="_blank"
                    rel="noreferrer"
                  >
                    가천대 강의/시간표 조회 페이지
                  </a>
                </p>
              </div>
              <div className="stat-chips">
                <span className="stat-chip">단과대 {colleges.length}개</span>
                <span className="stat-chip">학과 {departments.length}개</span>
                <span className="stat-chip">강좌 {liveCourses.length}개</span>
              </div>
            </div>
            <div className="api-grid">
              <label className="api-field">
                <span>년도</span>
                <input
                  type="number"
                  min="2000"
                  value={year}
                  onChange={(event) => setYear(event.target.value)}
                />
              </label>
              <label className="api-field">
                <span>학기</span>
                <select value={term} onChange={(event) => setTerm(event.target.value as typeof term)}>
                  <option value="10">1학기</option>
                  <option value="11">여름학기</option>
                  <option value="20">2학기</option>
                  <option value="21">겨울학기</option>
                </select>
              </label>
              <label className="api-field">
                <span>과정</span>
                <select
                  value={groupType}
                  onChange={(event) => setGroupType(event.target.value as typeof groupType)}
                >
                  <option value="20">학부(주간)</option>
                  <option value="21">학부(야간)</option>
                </select>
              </label>
              <button className="cta fill" type="button" onClick={loadInitial} disabled={loadingColleges}>
                {loadingColleges ? '불러오는 중…' : '단과대 다시 불러오기'}
              </button>
            </div>
            <div className="api-grid">
              <label className="api-field">
                <span>단과대</span>
                <select
                  value={selectedCollege}
                  onChange={(event) => setSelectedCollege(event.target.value)}
                  disabled={colleges.length === 0}
                >
                  <option value="">선택하세요</option>
                  {colleges.map((item) => (
                    <option key={item.code} value={item.code}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="api-field">
                <span>학과</span>
                <select
                  value={selectedDept}
                  onChange={(event) => setSelectedDept(event.target.value)}
                  disabled={departments.length === 0 || loadingDepartments}
                >
                  <option value="">선택하세요</option>
                  {departments.map((dept) => (
                    <option key={dept.code} value={dept.code}>
                      {dept.name}
                    </option>
                  ))}
                </select>
              </label>
              {loadingDepartments && <div className="api-meta">학과 목록을 불러오는 중…</div>}
              <button
                className="cta fill"
                type="button"
                onClick={loadCourses}
                disabled={!selectedDept || loadingCourses || loadingDepartments}
              >
                {loadingCourses ? '강좌 불러오는 중…' : '강좌 조회'}
              </button>
              <div className="api-meta">
                {year}년 · {term === '10' ? '1학기' : term === '20' ? '2학기' : term === '11' ? '여름학기' : '겨울학기'}
              </div>
            </div>
            {apiError && <div className="api-error">{apiError}</div>}
          </div>
        </div>
      </section>

      <div className="planner-grid">
        <section className="panel tab-panel">
          <div className="panel-head">
            <div>
              <p className="subtle">분반 선택</p>
              <h2>검색 · 필터 · 분반</h2>
            </div>
            <button
              className="toggle-btn"
              type="button"
              onClick={() => setExploreCollapsed((prev) => !prev)}
            >
              {exploreCollapsed ? '펼치기' : '접기'}
            </button>
          </div>
          {!exploreCollapsed && (
            <div className="tab-content">
              <div className="filters">
                <div className="search">
                  <label htmlFor="search">검색</label>
                  <input
                    id="search"
                    type="search"
                    placeholder="과목명 / 교수명 / 학수번호"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                  />
                </div>
                <div className="filter-group">
                  <span className="filter-label">이수구분</span>
                  <div className="filter-chips">
                    {(['all', ...availableIsuTypes] as ('all' | string)[]).map((value) => (
                      <button
                        key={value}
                        className={`chip ${isuFilter === value ? 'active' : 'ghost'}`}
                        type="button"
                        onClick={() => setIsuFilter(value)}
                      >
                        {value === 'all' ? '전체' : value}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="filter-group">
                  <span className="filter-label">요일</span>
                  <div className="filter-chips">
                    {(['all', ...dayOrder] as (Day | 'all')[]).map((value) => (
                      <button
                        key={value}
                        className={`chip ${dayFilter === value ? 'active' : 'ghost'}`}
                        type="button"
                        onClick={() => setDayFilter(value)}
                      >
                        {value === 'all' ? '전체' : value}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="panel courses inner">
                <div className="panel-head">
                  <div>
                    <p className="subtle">분반 목록</p>
                    <h2>과목 {filteredCourses.length}개</h2>
                  </div>
                  <p className="subtle">선택 후 아래 시간표를 확인하세요</p>
                </div>
                <div className="course-list">
                  {filteredCourses.map((course) => {
                    const selected = selectedIds.includes(course.id)
                    const hasConflict = conflictWithSelection(course)
                    return (
                      <article
                        key={course.id}
                        className={`course-card ${selected ? 'selected' : ''} ${
                          hasConflict ? 'conflict' : ''
                        }`}
                      >
                        <div className="course-top">
                          <div className="course-title">
                            <span className="code">{course.code}</span>
                            <h3>{course.name}</h3>
                          </div>
                          <div className="pill-row">
                            {course.category && <span className="pill outline">{course.category}</span>}
                            {course.area && <span className="pill">{course.area}</span>}
                          </div>
                        </div>
                        <p className="meta">
                          {course.professor} · {course.credit}학점
                          {course.department ? ` · ${course.department}` : ''}
                        </p>
                        <p className="time">
                          {formatSlots(course)}
                          {course.location ? ` · ${course.location}` : ''}
                        </p>
                        <div className="card-actions">
                          {hasConflict && <span className="conflict-label">시간 충돌</span>}
                          <button className="cta" type="button" onClick={() => toggleCourse(course)}>
                            {selected ? '제거' : '추가'}
                          </button>
                        </div>
                      </article>
                    )
                  })}
                  {filteredCourses.length === 0 && (
                    <div className="empty-state">
                      <strong>조건에 맞는 과목이 없습니다.</strong>
                      <p className="subtle">검색어나 필터를 바꿔 보세요.</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </section>

        <section className="panel timetable-panel">
          <div className="panel-head">
            <div>
              <p className="subtle">시간표</p>
              <h2>조합 미리보기</h2>
            </div>
            <div className="timetable-actions">
              <button className="chip ghost" type="button" onClick={() => setSaveModal(true)}>
                시간표 추가
              </button>
              <button className="chip" type="button" onClick={exportTimetable} disabled={exporting}>
                {exporting ? '이미지 생성 중…' : '시간표 이미지로 저장'}
              </button>
            </div>
          </div>
          <div className="timetable-and-saves">
            <div className="timetable-wrapper" ref={timetableRef}>
              <div className="panel-head subtle-head">
                <div className="stat-chips">
                  <span className="stat-chip">선택 {selectedCourses.length}과목</span>
                  <span className="stat-chip">총 {totalCredits}학점</span>
                  <span className={`stat-chip ${timetable.conflicts.size ? 'danger' : ''}`}>
                    {timetable.conflicts.size ? `충돌 ${timetable.conflicts.size}` : '충돌 없음'}
                  </span>
                </div>
                <span className="muted">
                  가천대 시간표 시뮬레이션{' '}
                  <a className="inline-link" href="https://info.gachon.ac.kr/ssu/showTimetable.do" target="_blank" rel="noreferrer">
                    데이터 출처
                  </a>
                </span>
              </div>
              <div className="timetable-scroll">
                <div className="grid" ref={timetableGridRef}>
                  <div className="cell head sticky"></div>
                  {dayOrder.map((day) => (
                    <div key={day} className="cell head">
                      {day}
                    </div>
                  ))}
                  {periods.slice(0, maxPeriod).map((period) => (
                    <Fragment key={period.num}>
                      <div className="cell head sticky">
                        <div className="period-label">{period.num}교시</div>
                        <div className="period-time">{period.time}</div>
                      </div>
                      {dayOrder.map((day) => {
                        const bucket = timetable.grid[day][period.num] ?? []
                        const crowded = bucket.length > 1
                        return (
                          <div
                            key={`${day}-${period.num}`}
                            className={`cell slot ${crowded ? 'conflict' : ''}`}
                          >
                            {bucket.length === 0
                              ? null
                              : bucket.map((course) => (
                                  <div
                                    key={`${course.id}-${period.num}-${day}`}
                                    className={`slot-pill ${
                                      timetable.conflicts.has(course.id) ? 'danger' : ''
                                    }`}
                                  >
                                    <span className="slot-name">{course.name}</span>
                                    <span className="slot-prof">{course.professor}</span>
                                    <span className="slot-code">{course.code}</span>
                                  </div>
                                ))}
                          </div>
                        )
                      })}
                    </Fragment>
                  ))}
                </div>
              </div>
            </div>
            <div className="saved-panel">
              <div className="list-head">
                <strong>저장된 시간표</strong>
                <span className="muted">{savedPlans.length}개</span>
              </div>
              <ul className="saved-list">
                {savedPlans.map((plan) => (
                  <li key={plan.id} className="saved-item">
                    <div>
                      <div className="saved-name">{plan.name}</div>
                      <div className="muted">{new Date(plan.createdAt).toLocaleString()}</div>
                    </div>
                    <div className="saved-actions">
                      <button className="chip ghost" type="button" onClick={() => loadPlan(plan)}>
                        불러오기
                      </button>
                      <button className="chip ghost danger" type="button" onClick={() => deletePlan(plan)}>
                        삭제
                      </button>
                    </div>
                  </li>
                ))}
                {savedPlans.length === 0 && <li className="muted">아직 저장된 시간표가 없습니다.</li>}
              </ul>
            </div>
          </div>
        </section>
      </div>

      {saveModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal">
            <h3>시간표 이름을 지어주세요</h3>
            <input
              className="plan-name-input"
              value={planName}
              onChange={(event) => setPlanName(event.target.value)}
              placeholder="예: 2025 1학기 전공 위주"
              autoFocus
            />
            <div className="modal-actions">
              <button className="chip ghost" type="button" onClick={() => setSaveModal(false)}>
                취소
              </button>
              <button className="chip" type="button" onClick={saveCurrentPlan}>
                저장
              </button>
            </div>
          </div>
        </div>
      )}

      <section className="banner footer-banner">
        <div className="banner-top">
          <div>
            <p className="muted">만든이</p>
            <strong>한국외대 컴퓨터공학부 23학번 강대현</strong>
          </div>
        </div>
        <div className="banner-links">
          <a href="https://github.com/daehyuh" target="_blank" rel="noreferrer">
            Github · daehyuh
          </a>
          <a href="https://www.instagram.com/daehyuh_/" target="_blank" rel="noreferrer">
            Instagram · @daehyuh_
          </a>
        </div>
      </section>

      <Analytics />
    </div>
  )
}

export default App
