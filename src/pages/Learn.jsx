import { ArrowLeft, ArrowRight, BookOpen, Check, GraduationCap } from 'lucide-react'
import { Link, NavLink, useParams } from 'react-router-dom'
import { Button, ButtonLink, PageHeading, Panel } from '../components/common/Ui'
import { courses } from '../data/courses'
import { useWorkspace } from '../services/storage/useWorkspace'
import styles from './Pages.module.css'

export default function Learn() {
  const { courseId, lessonIndex } = useParams()
  const { lessons, completeLesson } = useWorkspace()
  if (!courseId) return <>
    <PageHeading title="Learn chess" description="Build your skills through structured, bite-sized courses." />
    <div className={styles.grid}>{courses.map(course => {
      const count = course.lessons.filter((_, i) => lessons.includes(`${course.id}:${i}`)).length
      const next = course.lessons.findIndex((_, i) => !lessons.includes(`${course.id}:${i}`))
      return <Panel key={course.id} className={styles.card}>
        <span className={styles.iconBox}><GraduationCap size={23} /></span>
        <span className={styles.badge}>{course.level}</span>
        <h2>{course.title}</h2><p>{course.description}</p>
        <div className={styles.track}><div className={styles.fill} style={{ width: `${count / course.lessons.length * 100}%` }} /></div>
        <p>{count} of {course.lessons.length} lessons completed</p>
        <ButtonLink to={`/learn/${course.id}/${Math.max(0, next)}`}>{count ? 'Review course' : 'Start course'} <ArrowRight size={16} /></ButtonLink>
      </Panel>
    })}</div>
  </>
  const course = courses.find(c => c.id === courseId)
  const index = Number(lessonIndex)
  const lesson = course?.lessons[index]
  if (!course || !Number.isInteger(index) || !lesson) return <Panel><p>Lesson not found.</p><ButtonLink to="/learn">Browse courses</ButtonLink></Panel>
  const completed = lessons.includes(`${course.id}:${index}`)
  return <>
    <Link to="/learn" className={styles.badge}><ArrowLeft size={14} /> All courses</Link>
    <div style={{ height: 18 }} />
    <PageHeading title={course.title} description={`${course.level} · Lesson ${index + 1} of ${course.lessons.length}`} />
    <div className={styles.lessonLayout}>
      <Panel><h2 className={styles.panelTitle}>Course lessons</h2><nav className={styles.lessonNav} aria-label="Course lessons">
        {course.lessons.map((l, i) => <NavLink key={l.title} to={`/learn/${course.id}/${i}`}>
          {lessons.includes(`${course.id}:${i}`) ? <Check size={16} /> : <BookOpen size={16} />} {i + 1}. {l.title}
        </NavLink>)}
      </nav></Panel>
      <Panel className={styles.stack}>
        <div className={styles.lessonText}><span className={styles.badge}>Lesson {index + 1}</span>
          <h2 style={{ marginTop: 12 }}>{lesson.title}</h2><p>{lesson.body}</p>
          <h3>Try it yourself</h3><p>{lesson.practice}</p>
        </div>
        <div className={styles.toolbar}>
          <Button onClick={() => completeLesson(`${course.id}:${index}`)} disabled={completed}>{completed ? <><Check size={16} /> Completed</> : 'Mark complete'}</Button>
          {index < course.lessons.length - 1 ? <ButtonLink secondary to={`/learn/${course.id}/${index + 1}`}>Next lesson <ArrowRight size={16} /></ButtonLink>
            : <ButtonLink secondary to="/learn">Back to courses</ButtonLink>}
        </div>
      </Panel>
    </div>
  </>
}
