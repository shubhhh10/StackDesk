import { day, empty, uid } from './model'
import { maintain } from './desk'
const shelves = [
  [
    'Computing',
    'Clean Code|Robert C. Martin|2008',
    'Designing Data-Intensive Applications|Martin Kleppmann|2017',
    'Introduction to Algorithms|Thomas H. Cormen et al.|2009',
    'The Pragmatic Programmer|David Thomas & Andrew Hunt|1999',
    'Deep Learning|Ian Goodfellow et al.|2016',
    'Computer Networks|Andrew S. Tanenbaum|2011',
    'Code Complete|Steve McConnell|2004',
    'Refactoring|Martin Fowler|2018',
    'Grokking Algorithms|Aditya Bhargava|2016',
    'The Mythical Man-Month|Frederick Brooks|1975',
    'Algorithms to Live By|Brian Christian & Tom Griffiths|2016',
    'The Art of Computer Programming|Donald Knuth|1968',
    'The C Programming Language|Brian Kernighan & Dennis Ritchie|1978',
    'The Algorithm Design Manual|Steven Skiena|2008',
    'Structure and Interpretation of Computer Programs|Harold Abelson & Gerald Sussman|1996',
  ],
  [
    'Fiction',
    'The Guide|R. K. Narayan|1958',
    'The White Tiger|Aravind Adiga|2008',
    'The Namesake|Jhumpa Lahiri|2003',
    'Dune|Frank Herbert|1965',
    'The Hobbit|J. R. R. Tolkien|1937',
    'The Alchemist|Paulo Coelho|1988',
    'A Suitable Boy|Vikram Seth|1993',
    'The God of Small Things|Arundhati Roy|1997',
    '1984|George Orwell|1949',
    'The Palace of Illusions|Chitra Banerjee Divakaruni|2008',
    'The Shadow Lines|Amitav Ghosh|1988',
    'The Martian|Andy Weir|2011',
  ],
  [
    'Science',
    'Cosmos|Carl Sagan|1980',
    'A Brief History of Time|Stephen Hawking|1988',
    'The Selfish Gene|Richard Dawkins|1976',
    'Silent Spring|Rachel Carson|1962',
    'The Gene|Siddhartha Mukherjee|2016',
    'The Immortal Life of Henrietta Lacks|Rebecca Skloot|2010',
    'The Double Helix|James Watson|1968',
    'The Elegant Universe|Brian Greene|1999',
    'The Hidden Life of Trees|Peter Wohlleben|2015',
    'Six Easy Pieces|Richard Feynman|1994',
  ],
  [
    'Business',
    'The Lean Startup|Eric Ries|2011',
    'The Psychology of Money|Morgan Housel|2020',
    'Zero to One|Peter Thiel|2014',
    'The Innovator’s Dilemma|Clayton Christensen|1997',
    'Good to Great|Jim Collins|2001',
    'Shoe Dog|Phil Knight|2016',
    'The Goal|Eliyahu Goldratt|1984',
    'The Personal MBA|Josh Kaufman|2010',
  ],
  [
    'Humanities',
    'Thinking, Fast and Slow|Daniel Kahneman|2011',
    'India After Gandhi|Ramachandra Guha|2007',
    'The Discovery of India|Jawaharlal Nehru|1946',
    'Ways of Seeing|John Berger|1972',
    'The Design of Everyday Things|Don Norman|1988',
    'Atomic Habits|James Clear|2018',
    'The Story of Art|E. H. Gombrich|1950',
    'Deep Work|Cal Newport|2016',
    'Wings of Fire|A. P. J. Abdul Kalam|1999',
    'A Room of One’s Own|Virginia Woolf|1929',
  ],
]
export function sample() {
  const s = empty()
  shelves.forEach(([category, ...titles], n) => {
    s.categories.push({ id: category })
    for (const line of titles) {
      const [title, author, y] = line.split('|'),
        id = 'T' + (100 + s.books.length)
      s.books.push({
        title,
        author,
        id,
        year: +y,
        category,
        genre: category,
        isbn: '',
        publisher: '',
        cover: '',
        archived: false,
      })
      s.copies.push({
        id: 'BK' + (1001 + s.copies.length),
        book: id,
        shelf: String.fromCharCode(65 + n) + '-' + (1 + Math.floor(s.copies.length / 6)),
        archived: false,
      })
    }
  })
  for (let i = 0; i < 9; i++)
    s.copies.push({ id: 'BX' + (201 + i), book: s.books[i].id, shelf: 'R-2', archived: false })
  const names =
    'Mira Sen,Aarav Shah,Ananya Rao,Kabir Sethi,Riya Joshi,Vihaan Malhotra,Aditi Menon,Dev Mehta,Tara Gill,Zoya Khan,Samir Bose,Neha Arora,Arjun Nair,Isha Roy,Nikhil Das,Vani Patel,Sara Jain,Aman Batra,Kiran Verma,Dia Singh,Rohan Iyer,Avni Kapoor,Neil Paul,Leela Raj'.split(
      ',',
    )
  names.forEach((name, i) =>
    s.members.push({
      name,
      id: 'M' + (101 + i),
      email: 'reader' + i + '@example.invalid',
      active: true,
      course: i ? ['Computer Science', 'Design', 'Economics', 'Physics'][i % 4] : 'Library staff',
    }),
  )
  // Non-overlapping historical loans per barcode, followed by the current checkouts.
  for (let i = 0; i < 48; i++) {
    let start = -190 + ((i * 7) % 29)
    while (start < -27) {
      const length = 5 + ((i * 13 - start) % 13),
        issued = day(start),
        returned = day(start + length),
        id = uid(),
        copy = s.copies[i].id,
        member = s.members[1 + ((i - start) % 23)].id
      s.loans.push({ id, copy, member, issued, due: day(start + 14), returned, rate: 5, renewals: 0 })
      if (length > 14) {
        const amount = (length - 14) * 5
        s.fines.push({ id, loan: id, amount })
        s.payments.push({ id: uid(), fine: id, amount, paid: returned })
      }
      start += length + 3 + (i % 8) * 2
    }
  }
  for (let i = 0; i < 22; i++) {
    const copy = s.copies[i].id,
      member = s.members[i + 1].id
    const age = i < 5 ? 20 - i : i % 13
    s.loans.push({
      id: uid(),
      copy,
      member,
      issued: day(-age),
      due: day(14 - age),
      returned: null,
      rate: 5,
      renewals: 0,
    })
    s.activity.push({
      id: uid(),
      actor: 'M101',
      action: 'lend',
      detail: copy + ' · ' + member,
      created: day(-age) + 'T00:00:00.000Z',
    })
  }
  for (let i = 0; i < 9; i++)
    s.reservations.push({
      id: uid(),
      ticket: i + 1,
      member: i === 1 ? 'M102' : s.members[12 + i].id,
      copy: s.copies[1 + (i % 7)].id,
      status: 'waiting',
      expires: null,
    })
  s.activity.sort((a, b) => a.created.localeCompare(b.created))
  maintain(s)
  return s
}
