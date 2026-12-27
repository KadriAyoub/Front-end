import { Chessboard } from 'react-chessboard'
import { useWorkspace } from '../../services/storage/useWorkspace'
import styles from './Board.module.css'

export default function ChessBoard({ position, orientation = 'white', onMove, onSquareClick, squareStyles, mini = false, arrows }) {
  const { settings } = useWorkspace()
  const wood = settings.board === 'wood'
  return <div inert={mini || undefined} aria-hidden={mini || undefined} className={`${styles.board} ${mini ? styles.mini : ''} ${settings.pieces === 'contrast' ? styles.contrast : ''}`}>
    <Chessboard options={{
      position, boardOrientation: orientation,
      darkSquareStyle: { backgroundColor: wood ? '#936a4b' : '#456a91' },
      lightSquareStyle: { backgroundColor: wood ? '#e3c7a4' : '#b9d0e7' },
      boardStyle: { borderRadius: mini ? 5 : 10, overflow: 'hidden' },
      showNotation: !mini, allowDragging: Boolean(onMove), showAnimations: !mini,
      onPieceDrop: onMove ? ({ sourceSquare, targetSquare }) => Boolean(targetSquare && onMove(sourceSquare, targetSquare)) : undefined,
      onSquareClick: onSquareClick ? ({ square }) => onSquareClick(square) : undefined,
      squareStyles, arrows,
    }} />
  </div>
}
