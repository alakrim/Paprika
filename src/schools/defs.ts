// The eight schools. Four teach what the world will let you do if you pay it, four teach what to do with your hands.
// Each has its own way of talking; if you can swap two masters' lines and nobody notices, one of them is wrong.
import type { Talent, Value } from '../sim/psyche';
import type { Way } from '../sim/orgs';

export type Sid = 'pal' | 'rain' | 'cold' | 'spent' | 'stair' | 'yoke' | 'low' | 'tar';
export interface SchoolDef {
  id: Sid; name: string; short: string; magic: boolean; color: number;
  /** a place of its own, or the town it keeps a hall in */
  seat: string; hall?: boolean; way: Way; creed: Partial<Record<Value, number>>; titles: string[]; rivals: Sid[]; gift: Talent[];
  blurb: string; price: string; wrong: string;
  /** a fitting first head for a hall school is found by these */
  jobs: string[];
  say: {
    master: string[]; pupil: string[]; member: string[];
    /** to somebody not yet in */
    ask: string; test: string; passed: string; reject: string;
    teach: string; unready: string; rankUp: string; expel: string; twoHats: string;
    rival: Partial<Record<Sid, string>>;
  };
}

export const SCHOOLS: SchoolDef[] = [
  { id: 'pal', name: 'The Palimpsest', short: 'Palimpsest', magic: true, color: 0x9ae0b0, seat: 'palimpsest', way: 'wisest', creed: { truth: 1, craft: 0.6, tradition: 0.5, pleasure: -0.3 }, titles: ['blank', 'scrivener', 'reader', 'Keeper of the Margin'], rivals: ['stair'], gift: ['recall', 'wit', 'gift'], jobs: ['scribe'],
    blurb: 'Magic written over things. The world gives way to somebody who can say exactly what was there before.',
    price: 'Every working costs a memory. They write it down first, so they know what it was they no longer know.',
    wrong: 'The Keeper holds the ledgers, and could write down that you were somebody else.',
    say: {
      master: ['It says here that I was once quick to anger. I have no reason to doubt it.', 'We are careful people. We have had to be. The careless ones do not remember being careless.', 'It says here that it rained the day you came. It has not happened yet. Somebody has been writing ahead again.'],
      pupil: ['I spent my grandmother on a wall. It was a very good wall.', 'It says here I am nineteen. It says it twice, so.', 'I keep a list of things I must not spend. I cannot remember why the third one is on it.'],
      member: ['It says here that we have spoken before. Was it pleasant?', 'I have your name written down. I have nothing written next to it.', 'The second reading is where it hurts.'],
      ask: 'You want in. It says here that everyone says they have nothing they would mind losing.', test: 'Then give us one thing. Choose a place you have been. You will not miss it, which is the whole difficulty.', passed: 'Done. You will not notice. I noticed. I have written down that you were brave about it.', reject: 'No. It says here that I turned away somebody like you before. It does not say why. I will trust myself.',
      teach: 'Sit. Read it back to me until you cannot.', unready: 'It says here you are not ready. That is in my own hand, and fresh.', rankUp: 'I have changed what you are called in the ledger. It is now true.', expel: 'I have struck your name. In a week I shall not know there was one to strike.', twoHats: 'It says here you wear another school\'s colours. It does not say you told us.',
      rival: { stair: 'The people on the stair say we scraped their page. It says here that we did not. It says it in a very fresh ink.' } } },
  { id: 'rain', name: 'The Raincount', short: 'Raincount', magic: true, color: 0x6ab0e8, seat: 'raincount', way: 'richest', creed: { craft: 0.6, safety: 0.5, power: 0.6, care: -0.3 }, titles: ['bucket', 'factor', 'reeve of clouds', 'Comptroller'], rivals: ['spent'], gift: ['gift', 'cunning', 'wit'], jobs: ['merchant', 'scribe'],
    blurb: 'Weather is not made. It is borrowed from a place that has it, and carried here, and owed.',
    price: 'Somebody else goes without. The school keeps honest accounts of exactly who.',
    wrong: 'The accounts are honest. The repayments are late.',
    say: {
      master: ['Every drop on this hill belongs to somebody. I find that steadying.', 'We lend at no interest. We borrow at none either. You can see how one gets ahead.', 'A drought is only a loan seen from the wrong end.'],
      pupil: ['I dropped a whole afternoon of sleet on the privy. I have to give back every flake.', 'My mother farms. I have not told her where this month went.', 'Count first. Then pull. Then count, because it is never the same.'],
      member: ['Fine weather. Somebody\'s.', 'The tanks are low. The tanks are always low on paper.', 'If it rains on you here, sign for it.'],
      ask: 'Before you borrow anything you will look at who you are borrowing from.', test: 'Go to the town on the other end of our biggest debt. Ask somebody who farms there how the season is. Come back and tell me you would still like to join.', passed: 'You looked, and you came back. Those are the two qualifications, I am sorry to say.', reject: 'No credit.',
      teach: 'Hold your hand out. You are not catching it. You are taking it off somebody.', unready: 'Your limit is your limit.', rankUp: 'Your credit has been extended.', expel: 'Account closed.', twoHats: 'You are carried on two ledgers. One of us is being cheated and I prefer it not be me.',
      rival: { spent: 'The orchard people say we killed their trees. We borrowed. The distinction is chiefly in the spelling.' } } },
  { id: 'cold', name: 'The Cold Hearth', short: 'Cold Hearth', magic: true, color: 0xb8e8f8, seat: 'winterwatch', hall: true, way: 'elect', creed: { care: 1, safety: 0.6, duty: 0.4, glory: -0.5 }, titles: ['kindling', 'banked', 'ember keeper', 'Warden of the Hearth'], rivals: ['tar'], gift: ['hardy', 'gift', 'charm'], jobs: ['priest', 'innkeeper', 'herder'],
    blurb: 'Their working takes heat, and takes it from whoever does it. So they take turns being warm.',
    price: 'Body heat. Nobody sleeps alone; the rule is older than any of the others and it is the only one with teeth.',
    wrong: 'Somebody always has to be the cold one tonight, and it is surprising how often it is the same somebody.',
    say: {
      master: ['Come in. Shut it behind you. That is most of the doctrine.', 'You may think what you like of anybody here. You still lie next to them.', 'Love is not required. Feet are.'],
      pupil: ['I snore. They voted to keep me anyway.', 'My first frost I could not feel my mouth for a day. Somebody held a cup for me.', 'Whose turn is it. It is mine. It is always mine after a fight.'],
      member: ['Your hands are warm. Sorry. One notices.', 'Eat something. You look unbanked.', 'There is room by the wall, if you are not particular.'],
      ask: 'Nobody joins us by saying so.', test: 'Stay a night. Be here when it is dark and be here when it is not. We will see whether you take more than you give.', passed: 'You did not once pull the blanket. Welcome.', reject: 'Not this winter, love.',
      teach: 'Give me your hand. When it goes numb, that is the lesson starting.', unready: 'Not yet. You would not get warm again.', rankUp: 'You are trusted with the middle of the row now. It is the warm place. Do not let it go to your head.', expel: 'Take your blanket. It is yours. We were never going to keep it.', twoHats: 'You have been sleeping somewhere else.',
      rival: { tar: 'The Tariff hires our cold ones to guard warehouses. By the night. Alone.' } } },
  { id: 'spent', name: 'The Orchard of Spent Years', short: 'the Spent', magic: true, color: 0xa8d860, seat: 'brackenford', hall: true, way: 'named', creed: { care: 0.8, tradition: 0.7, truth: 0.3, pleasure: -0.6 }, titles: ['seedling', 'graft', 'trunk', 'Eldest'], rivals: ['rain'], gift: ['gift', 'hardy', 'hands'], jobs: ['farmer', 'alchemist'],
    blurb: 'Growing things will answer anybody willing to pay them in years.',
    price: 'Years, off the far end. A healer of forty can look seventy and be good company about it.',
    wrong: 'The poor members sell their years to the rich families a spring at a time.',
    say: {
      master: ['Slowly. Whatever it is, slowly. I cannot afford it otherwise.', 'I am thirty-six. Do the arithmetic where I cannot see you.', 'A graft takes or it does not. You learn which in a year, so you learn not to hurry to find out.'],
      pupil: ['It only cost me a month. I did not much like that month.', 'Eldest says prune the wish before you prune the branch.', 'I grew a whole hedge in a morning. I had a grey hair by noon. Worth it.'],
      member: ['Good weather for waiting.', 'Every tree in the rows is somebody. Do not lean on Aunt.', 'You are young. Sorry. It is just very noticeable from here.'],
      ask: 'We take people who can do a slow errand and not improve it.', test: 'Carry this cutting to a shrine in another town. Let it sit in the light there. Bring it back. Do not water it, it has had enough advice.', passed: 'It is alive and you did nothing clever to it. You may stay.', reject: 'No. You would spend it all the first week.',
      teach: 'Put your palm on the bark. Think of a birthday you have not had.', unready: 'You are green wood. Next season.', rankUp: 'You have been grafted higher. It will ache.', expel: 'Some branches are cut for the sake of the tree. I am sorry. I am. Go.', twoHats: 'One cannot be grafted to two trunks. I have watched people try.',
      rival: { rain: 'The Raincount took one summer from us. They have the paper that says they will give it back.' } } },
  { id: 'stair', name: 'The Second Stair', short: 'Second Stair', magic: false, color: 0xd8704a, seat: 'second-stair', way: 'wisest', creed: { justice: 0.8, duty: 0.6, safety: 0.3, glory: -0.7, power: -0.4 }, titles: ['step', 'threshold', 'doorpost', 'the Lintel'], rivals: ['pal', 'tar'], gift: ['hardy', 'might', 'grace'], jobs: ['warrior', 'guard', 'priest'],
    blurb: 'Nobody strikes first. Everything they know begins with the other man\'s blow.',
    price: 'You wait. Sometimes what you are waiting beside does not survive the wait.',
    wrong: 'Tallow Ford burned while a master of the Stair stood watching, waiting to be struck.',
    say: {
      master: ['After you.', 'Anger is quick. Let it go first, and see where it leaves its side open.', 'I have been wrong once by waiting and many times by not.'],
      pupil: ['I flinched. She saw. She sees everything that happens before the thing.', 'My arms are all bruise. I am very pleased with them.', 'They call us slow in the Rest. They come at us in twos to prove it.'],
      member: ['After you. No, truly.', 'The stone has not fallen.', 'You stand like someone who goes first.'],
      ask: 'Will you wait? Everybody says yes, at once, which is an answer.', test: 'One of mine will strike you three times. Do nothing back. You may stand any way you like.', passed: 'Three. And your hand only went to the hilt once. That is a very good once.', reject: 'You went first. Go first somewhere else.',
      teach: 'Hit me. Good. Now watch what I did not do.', unready: 'You are still in a hurry to learn how to be slow.', rankUp: 'You may stand in the next doorway up.', expel: 'You struck first. There is nothing to discuss, and I would have liked to.', twoHats: 'You have a second master. Does the second know you wait?',
      rival: { pal: 'The paper people had our account of Tallow Ford to copy. It came back with a page washed. They do not remember washing it. Convenient for somebody.', tar: 'The other side paid the Tariff to be at Tallow Ford. The Tariff does not wait for anything.' } } },
  { id: 'yoke', name: 'The Yoke', short: 'the Yoke', magic: false, color: 0xe0b860, seat: 'tollens-rest', hall: true, way: 'named', creed: { duty: 0.8, care: 0.5, tradition: 0.5, freedom: -0.7 }, titles: ['single', 'paired', 'old pair', 'Yokemaster'], rivals: ['low'], gift: ['grace', 'might', 'charm'], jobs: ['warrior', 'guard', 'porter'],
    blurb: 'They fight in twos and only in twos. A lone fighter of the Yoke is not allowed to be one.',
    price: 'Your partner. If they die you do not fight again, however good you were.',
    wrong: 'The best sword in the Rest has not been permitted to touch one since spring.',
    say: {
      master: ['We are pleased to meet you.', 'A man alone has a back. We have two fronts.', 'We choose your other half for you. You may object. We have heard them all.'],
      pupil: ['We are not speaking to each other this week. We will still fight. That is the awful part.', 'She goes left. I have told her. We go left, then.', 'We ate the same bad egg, on principle.'],
      member: ['We wish you good day.', 'Where is your other one?', 'We were just saying.'],
      ask: 'One person cannot ask. It is half a question.', test: 'Come back with somebody who will stand beside you. Anybody who means it.', passed: 'There are two of you. We can hear you now.', reject: 'We are sorry. We cannot take half.',
      teach: 'Back to back. No, closer. You should be able to feel what we are about to do.', unready: 'You are not yet two enough.', rankUp: 'We count you among the old pairs. Do not mind that there is only one of you.', expel: 'We have set your post down.', twoHats: 'Which of you joined the other lot?',
      rival: { low: 'The lodge people hunt like a pack and then each goes home to his own fire. We find that shameless.' } } },
  { id: 'low', name: 'The Low School', short: 'Low School', magic: false, color: 0xc89858, seat: 'antler-lodge', way: 'strongest', creed: { freedom: 0.9, novelty: 0.3, craft: 0.3, tradition: 0.3, power: -0.2 }, titles: ['pup', 'yearling', 'grown', 'Old One'], rivals: ['yoke'], gift: ['grace', 'hardy', 'might'], jobs: ['hunter', 'herder'],
    blurb: 'Their teachers are animals. They go out, watch, get bitten, and bring back the way of it.',
    price: 'You may never kill the kind that taught you. And some learn it so well they do not come back to being people.',
    wrong: 'There are six empty sleeping places and nobody will say the word lost.',
    say: {
      master: ['Sit. Lower.', 'Boar starts. Wolf looks sideways. Bear stops. Learn stopping.', 'Talk less. You are frightening the lesson.'],
      pupil: ['Bit me. Good bite.', 'Three days in a ditch. Saw how she turns. Worth the cough.', 'I can nearly do the ears.'],
      member: ['Hm.', 'You smell of town. It washes.', 'Wind is behind you. Move.'],
      ask: 'Want in?', test: 'Go find one. Deer, wolf, boar, anything with its own mind. Get close. Look. Do not touch. Come back with your eyes different.', passed: 'Yes. You have been looked at back. Good.', reject: 'Loud. Go.',
      teach: 'Watch my feet. Not my face. Animals do not have your face.', unready: 'Still walking on your heels.', rankUp: 'Grown a bit.', expel: 'You killed a teacher. Go. Do not come at night either.', twoHats: 'Two smells on you.',
      rival: { yoke: 'Twos. One gets cold feet, both stand still. Hm.' } } },
  { id: 'tar', name: 'The Honest Tariff', short: 'the Tariff', magic: false, color: 0xd8c040, seat: 'saltmere', hall: true, way: 'richest', creed: { pleasure: 0.6, power: 0.5, freedom: 0.4, craft: 0.3, duty: -0.3 }, titles: ['hireling', 'journeyman', 'contractor', 'the Rate'], rivals: ['cold', 'stair'], gift: ['cunning', 'might', 'charm'], jobs: ['warrior', 'merchant', 'porter', 'guard'],
    blurb: 'A school of arms that sells what it teaches, by the hour, to whoever asks, at a posted price.',
    price: 'Coin. Theirs and yours, and they are scrupulous about the difference.',
    wrong: 'They have been hired by both sides of the same quarrel more than once, and billed both.',
    say: {
      master: ['Rates are on the board. Sentiment is extra.', 'A free sword is one somebody else is paying for. Find out who.', 'We have never broken a contract. We have read several very closely.'],
      pupil: ['My first fee was a goose. I had to declare the goose.', 'Kill is one price. Frighten is another, and honestly harder.', 'I owe the school eleven crowns for the lesson where I learned about debt.'],
      member: ['Looking or buying?', 'Nothing personal. Personal is a surcharge.', 'You carry that sword like it was free.'],
      ask: 'Membership is earned, which is to say it is collected.', test: 'There is an account outstanding with somebody in town. Collect it. How is your affair.', passed: 'Paid in full and nobody is bleeding. Or somebody is and it is not on our invoice.', reject: 'We do not extend credit to the unpromising.',
      teach: 'This is a demonstration. Demonstrations are billed as instruction.', unready: 'Above your grade, therefore above your rate.', rankUp: 'Your day rate has gone up. Congratulations, you are now harder to hire.', expel: 'Your contract is terminated under the fourth clause. You will not have read it.', twoHats: 'You are under another retainer. We have a clause.',
      rival: { cold: 'Sweet people. Underprice everything.', stair: 'They blame us for the ford. We were engaged to hold one bank. We held it.' } } },
];
export const SCHOOL = Object.fromEntries(SCHOOLS.map((s) => [s.id, s])) as Record<Sid, SchoolDef>;
