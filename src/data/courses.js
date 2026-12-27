export const courses = [
  {
    id: 'opening', title: 'Opening principles', level: 'Beginner', description: 'Develop your pieces, control the center, and keep your king safe.',
    lessons: [
      { title: 'Control the center', body: 'The central squares e4, d4, e5, and d5 give your pieces room to move. Opening with a central pawn or attacking the center with a piece helps you influence the whole board.', practice: 'Look at the starting position. Which pawn moves can occupy the center immediately?' },
      { title: 'Develop your pieces', body: 'Move your knights and bishops off their starting squares early. Developing with a purpose helps you contest the center and prepares your king to castle.', practice: 'Compare Nf3 and Nh3 from the starting position. Which knight controls more central squares?' },
      { title: 'Castle your king', body: 'Castling moves your king toward safety and brings a rook closer to the center. The king and rook must not have moved, the path must be clear, and the king cannot cross an attacked square.', practice: 'Try clearing the kingside bishop and knight before castling in a practice game.' },
      { title: 'Connect your rooks', body: 'After developing your minor pieces and moving the queen, your rooks can support each other along the back rank. Before moving a piece twice, look for a useful developing move.', practice: 'Review a game and count how many opening moves were spent moving the same piece twice.' },
    ],
  },
  {
    id: 'tactics', title: 'Tactical patterns', level: 'Intermediate', description: 'Recognize forks, pins, and combinations in real positions.',
    lessons: [
      { title: 'Spot a fork', body: 'A fork attacks two or more targets at once. Knights are especially good at forking a king and a valuable piece because their attacks cannot be blocked.', practice: 'Look for checks that also attack an undefended piece.' },
      { title: 'Understand pins', body: 'A pin restricts a piece because moving it would expose a more valuable target. An absolute pin against the king makes moving the pinned piece illegal.', practice: 'Look for bishops and rooks aligned with an enemy king.' },
      { title: 'Find skewers', body: 'A skewer attacks a valuable piece through a line. When that piece moves, a less valuable piece behind it can be captured.', practice: 'Scan files and diagonals for two enemy pieces on the same line.' },
      { title: 'Back-rank tactics', body: 'A king trapped behind its own pawns may be vulnerable to a rook or queen on the back rank. Check escape squares before committing to the attack.', practice: 'Use the daily puzzle to look for a back-rank check.' },
    ],
  },
  {
    id: 'endgames', title: 'Endgame technique', level: 'Advanced', description: 'Convert advantages with precise king and pawn play.',
    lessons: [
      { title: 'Activate the king', body: 'With fewer pieces on the board, the king becomes a strong fighting piece. Bring it toward the center to support pawns and attack weaknesses.', practice: 'Compare the activity of both kings in a simplified position.' },
      { title: 'The opposition', body: 'When kings face each other with one square between them, the side to move may have to yield ground. Use this relationship to help a king penetrate.', practice: 'Explore a king-and-pawn ending with either side to move.' },
      { title: 'Passed pawns', body: 'A passed pawn has no opposing pawn ahead of it on its own or neighboring files. Support it with your king and calculate the race to promotion.', practice: 'Count the moves each pawn needs to promote.' },
      { title: 'Rook activity', body: 'Active rooks often matter more than passive pawn defense. Seek open files and consider placing a rook behind a passed pawn.', practice: 'Identify the most active square for each rook in a rook ending.' },
    ],
  },
]
export const lessonCount = courses.reduce((sum, course) => sum + course.lessons.length, 0)
