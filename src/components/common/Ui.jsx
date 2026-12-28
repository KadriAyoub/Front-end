import { Link } from 'react-router-dom'
import styles from './Ui.module.css'

export function ButtonLink({ to, children, secondary = false }) {
  return <Link to={to} className={secondary ? styles.secondary : styles.primary}>{children}</Link>
}
export function Button({ children, secondary = false, className = '', ...props }) {
  return <button className={`${secondary ? styles.secondary : styles.primary} ${className}`} {...props}>{children}</button>
}
export function PageHeading({ title, description, children, className = '' }) {
  return <div className={`${styles.heading} ${className}`}><div><h1>{title}</h1>{description && <p>{description}</p>}</div>{children}</div>
}
export function Panel({ children, className = '' }) {
  return <section className={`${styles.panel} ${className}`}>{children}</section>
}
export function SectionHeading({ title, action }) {
  return <div className={styles.sectionHeading}><h2>{title}</h2>{action}</div>
}
export function EmptyState({ icon: Icon, title, children }) {
  return <div className={styles.empty}>{Icon && <Icon size={24} />}<strong>{title}</strong><p>{children}</p></div>
}
