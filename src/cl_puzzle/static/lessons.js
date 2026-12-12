export const lessons = [
  {
    title: 'AND gate',
    goal: 'Flip the blue goal edge to point right.',
    rule: 'Every gate needs at least 2 coming in. We call this one AND because it takes both reds (1\u00a0+\u00a01) to replace the blue.',
    takeaway: 'Both red wires together give you 1\u00a0+\u00a01\u00a0=\u00a02. Could a single wire do the same job?',
    steps: [
      [(s) => (s & 3) === 3, 'Point both red wires inward.'],
      [(s) => s & 4, 'Flip the blue goal edge.'],
    ],
    demo: [
      'The counter reads 2 / 2. The blue wire supplies 2, and the gate needs at least 2. Sending blue out now would leave 0.',
      'One red adds 1. Removing blue would still leave just 1, short of the minimum.',
      'Both reds supply 2 together. The blue edge is now free to turn.',
      'Blue points out. The two reds supply 1 + 1 = 2. Even if you hid the AND label, the weights would still require both reds.',
    ],
  },
  {
    title: 'OR gate',
    goal: 'Use either branch to free the goal edge.',
    rule: 'AND and OR are names for the wiring. Both need at least 2 coming in. Here, either blue wire supplies 2 on its own.',
    takeaway: 'Both reds or either blue. AND and OR just describe how the wires meet the same minimum of 2.',
    steps: [
      [(s) => s & 15, 'Feed a left gate from a port.'],
      [(s) => s & 48, 'Send blue to the middle gate.'],
      [(s) => s & 64, 'Flip the goal edge.'],
    ],
    demo: [
      'The minimum is still 2. This time all three wires at each gate carry 2. Try either branch.',
      'The upper OR has a spare input. Its other incoming blue can now leave.',
      'Now the middle OR has two incoming blues. The lower branch can stay untouched.',
      'The top branch alone supplies 2. The bottom branch could do the same. That choice is where OR gets its name.',
    ],
  },
  {
    title: 'Signal split',
    goal: 'Send two red signals across the gap.',
    rule: 'Run an AND backwards. One blue input lets both reds leave, one at a time. They can then feed another AND.',
    steps: [
      [(s) => s & 1, 'Feed blue into the left AND.'],
      [(s) => (s & 6) === 6, 'Flip both curved edges.'],
      [(s) => s & 8, 'Send blue out on the right.'],
    ],
    demo: [
      'These two red edges connect the same pair of vertices. Each has its own direction.',
      'Blue replaces both incoming reds. They are now individually free to reverse.',
      'Halfway through the split. The receiving gate still lacks one unit to release its output.',
      'Both red signals arrived. The right AND can now send blue out.',
      'This is fan-out followed by recombination. Each change required a separate choice.',
    ],
  },
  {
    title: 'Color conversion',
    goal: 'Carry a signal through three AND gates.',
    rule: 'A spare red input supplies half a gate’s demand. One more red can free a blue, or a blue can free a red.',
    steps: [
      [(s) => (s & 3) === 3, 'Feed both reds into the left.'],
      [(s) => (s & 20) === 20, 'Pass blue, then red, to the right.'],
      [(s) => s & 64, 'Flip the goal edge.'],
    ],
    demo: [
      'Two auxiliary red inputs are already in place. Keep them there while moving the main signal.',
      'One red is only half the left gate’s demand.',
      'With two reds in, the blue link can go right.',
      'The middle gate can release either red. Choose the one connected to the next gate.',
      'The existing lower red and the new red add to 2 at the last AND.',
      'A blue signal has crossed a red link. The auxiliary inputs played the role of a constant 1.',
    ],
  },
  {
    title: 'One-bit latch',
    goal: 'Switch which AND feeds the central OR.',
    rule: 'The vertical red edge stores a bit. While the central OR sends blue left, one AND must feed it, pinning the red edge.',
    steps: [
      [(s) => s & 4, 'Unlock from the left.'],
      [(s) => s & 32, 'Switch the vertical red bit.'],
      [(s) => s & 16, 'Feed the OR from below.'],
    ],
    demo: [
      'The triangle is a memory cell. The upper AND must receive the vertical red because it feeds blue into OR.',
      'Supply the left gate so it can return the horizontal blue edge.',
      'Unlock. The central OR no longer needs either diagonal.',
      'Point both diagonals away from OR. Neither AND depends on the red bit now.',
      'Write. The vertical red can change direction while both ANDs have blue.',
      'Complete the pair of red inputs on the lower AND.',
      'The lower branch now holds the bit. Returning the unlock edge to the left would lock it.',
    ],
  },
  {
    title: 'Locked memory',
    goal: 'Write the other bit, then relock it.',
    rule: 'The final AND checks two facts. Its short red proves the top branch is free. Its long red requires the latch to be locked.',
    steps: [
      [(s) => s & 16, 'Unlock and switch the bit.'],
      [(s) => (s & 24) === 24 && !(s & 2), 'Restore the leftward blue.'],
      [(s) => s & 256, 'Feed the last AND and flip.'],
    ],
    demo: [
      'The long red connects the leftmost AND to the final AND. This wire will test the lock.',
      'Unlock the OR. During the write, the left AND needs both reds and cannot assert the long one.',
      'Give the upper AND its blue input.',
      'Write the bit by turning the vertical red down.',
      'The lower AND now supplies the OR.',
      'Relock. The same horizontal blue has moved twice. The vertical bit cannot change now.',
      'The upper AND can send its output right.',
      'Returning the long red proves the lock is restored.',
      'The final AND certifies both conditions. Lockable bits let larger circuits remember previous choices.',
    ],
  },
]

export const ideas = [
  [
    'Legal vs. reachable',
    'A valid arrangement might be impossible to reach from here. Look for a pair of gates that would need to move together.',
  ],
  [
    'Choice',
    'Nondeterministic means you choose which legal move to try. Different orders can lead to the same position.',
  ],
  [
    'Reversibility',
    'Every legal move has a legal inverse. If a branch takes you nowhere, you can always retrace it.',
  ],
  [
    'Counting states',
    'Every arrow is one bit. An extra edge doubles the possible orientations before the inflow test.',
  ],
  [
    'Dependencies',
    'Work back from the marked edge. Which incoming weight could replace it, and what would free that edge?',
  ],
  [
    'Branching',
    'A choice can postpone another choice. Try setting up two independent supplies before moving through the middle.',
  ],
  [
    'Backtracking',
    'Even a shortest route here must flip an edge twice. Restoring a wire can leave another part of the circuit changed.',
  ],
  [
    'Search layers',
    'Breadth-first search visits positions in order of distance. The first goal it finds gives an exact minimum move count.',
  ],
  [
    'State vs. history',
    'Only the arrows matter. If two paths meet at one orientation, every possible continuation is the same.',
  ],
  [
    'Time and space',
    'Many paths share the same states. A solver can remember visited states to save time, at the cost of memory.',
  ],
  [
    'Memory',
    'Try thinking of a cycle as stored information. Which edges have to return to their starting direction to release the next cycle?',
  ],
  [
    'PSPACE',
    'A position takes one bit per edge. Finding a route can require exploring exponentially many positions. The general decision problem is PSPACE-complete.',
  ],
]
