/* SkillGate core lessons: finance essentials written in full, with every number checked.
   They open instantly and come before AI-written lessons when the learner's goal is about finance. */
(function (global) {
  var BLANK = { kind: 'none', title: '', caption: '', labels: [], values: [], values2: [], series_name: '', series_name2: '', steps: [], columns: [], rows: [] };
  function range(symbol, label, min, max, value) { return { symbol: symbol, label: label, min: min, max: max, value: value }; }
  function mcq(prompt, options, correct, hints, solution, mistake) { return { format: 'mcq', prompt: prompt, options: options, correct_option: correct, numeric_answer: 0, numeric_tolerance: 0, answer_text: options[correct], hints: hints, solution: solution, common_mistake: mistake }; }
  function numeric(prompt, answer, tol, text, hints, solution, mistake) { return { format: 'numeric', prompt: prompt, options: [], correct_option: 0, numeric_answer: answer, numeric_tolerance: tol, answer_text: text, hints: hints, solution: solution, common_mistake: mistake }; }

  var LESSONS = [
    { key: 'equity', level: 1, concept_title: 'Equity: what is really yours',
      hook: { situation: 'You buy a $300,000 house. You put in $60,000 of your own money and borrow the other $240,000. A year later the house is worth 10% more.', question: 'The house went up 10%. So why did your own money go up 50%?' },
      analogy: { picture: 'You and a friend buy a pizza. Your friend is promised exactly 4 slices, no matter what. You get whatever is left. If the pizza turns out bigger, your friend still gets 4 slices. All the extra is yours. If it turns out smaller, all of the loss is yours too.', links: ['The whole pizza = everything you own (assets)', 'Your friend\'s 4 fixed slices = the loan (liabilities)', 'What is left for you = your equity'] },
      visual: { kind: 'balance', title: 'After the house rises to $330,000', columns: ['Side', 'Item', 'Amount'], rows: [['Assets', 'House', '330,000'], ['Liabilities', 'Loan', '240,000'], ['Equity', 'Yours', '90,000']] },
      notice: 'The loan did not move. The house grew by $30,000, and every dollar of that landed in the last box: yours.',
      terms: [{ symbol: 'A', meaning: 'assets: what you own' }, { symbol: 'L', meaning: 'liabilities: what you owe' }, { symbol: 'E', meaning: 'equity: what is left for you' }],
      build: [
        { say: 'Everything you own was paid for by someone: either a lender or you. There is nobody else.', math: 'A = L + E' },
        { say: 'So to find your part, start with everything and take away the lender\'s part.', math: 'E = A - L' },
        { say: 'On day one, that is the $60,000 you put in.', math: '300000 - 240000 = 60000' },
        { say: 'Now the house is worth more, but the loan is a fixed promise. Only A changes.', math: '330000 - 240000 = 90000' },
        { say: 'You went from 60,000 to 90,000. Compare the gain with what YOU put in, not with the whole house.', math: '30000 / 60000 = 50%' }],
      explore: { formula: 'H*(1+g/100)-D', y_label: 'your equity ($)', x: range('g', 'House price change (%)', -30, 30), sliders: [range('D', 'Loan ($)', 0, 290000, 240000), range('H', 'House price at the start ($)', 200000, 400000, 300000)], try_this: 'Slide the price change to -20. Then make the loan smaller and try again. Which owner sleeps better?' },
      example: { setup: 'A company owns $100 million of things and owes $80 million.', steps: ['Its equity is what is left: 100 - 80 = 20 million.', 'Its assets lose 10% of their value: 100 * 0.9 = 90 million.', 'The debt is still 80 million, so equity is now 90 - 80 = 10 million.'], answer: 'A 10% fall in assets wiped out half of the owners\' money. Debt makes good news better and bad news worse.' },
      check: { question: 'Same house, same loan. This time the price falls 20%. How much of the house is really yours?', options: ['$48,000', '$0', '$12,000'], why: 'The house is worth 300,000 * 0.8 = 240,000. That is exactly the loan, so nothing is left for you.', correct_option: 1 },
      trap: { belief: 'If something I own rises 10%, I am 10% richer.', truth: 'Only if you own all of it. With borrowed money, the whole gain or loss falls on your smaller part.' },
      one_line: 'Equity is what is left for you after everyone you owe has been paid.',
      payoff: 'The house gained $30,000. The lender\'s share was fixed, so all of it went to you, and $30,000 is half of the $60,000 you put in.',
      key_points: ['Assets = liabilities + equity, always', 'Lenders are paid first, owners get the rest', 'Debt magnifies gains and losses'],
      question: numeric('A company has assets of $500 million and debts of $350 million. Its assets rise in value by 10%. What is its equity now, in $ millions?', 200, 0.5, '$200 million', ['Find the new value of the assets first.', 'The debt does not change when the assets do.'], 'New assets: 500 * 1.1 = 550. The debt stays at 350. Equity: 550 - 350 = 200, up from 150.', 'Raising the equity itself by 10%, from 150 to 165. The 10% applies to all the assets.') },

    { key: 'compound', level: 1, concept_title: 'Compound growth',
      hook: { situation: 'Ana and Ben each invest $1,000 once, at 7% a year, and never touch it. Ana leaves it for 40 years. Ben leaves it for 30.', question: 'Ana waited only a third longer. So why does she end up with about twice as much?' },
      analogy: { picture: 'Roll a small snowball down a snowy hill. Each turn, snow sticks to its surface. Now it is bigger, with more surface, so the next turn picks up even more. Most of its size comes from the last few turns.', links: ['The snowball = your money', 'The snow it picks up = this year\'s growth', 'The length of the hill = time'] },
      visual: { kind: 'bar', title: 'What $1,000 becomes at 7% a year', labels: ['10 years', '20 years', '30 years (Ben)', '40 years (Ana)'], values: [1967, 3870, 7612, 14974], series_name: '$' },
      notice: 'Every bar covers the same 10 extra years, yet each one is roughly double the last. The steps are equal in time but not in money.',
      terms: [{ symbol: 'P', meaning: 'money you start with' }, { symbol: 'r', meaning: 'growth each year, as a decimal' }, { symbol: 't', meaning: 'number of years' }],
      build: [
        { say: 'After one year you still have your money, plus a slice of it.', math: 'P + P*r' },
        { say: 'Both pieces contain P, so take it out. A whole year is just multiplying by one number.', math: 'P*(1+r)' },
        { say: 'Year two starts from the bigger amount. So multiply that by the same number again.', math: 'P*(1+r)*(1+r)' },
        { say: 'Each year is one more multiplication. A power is simply a short way to write that.', math: 'P*(1+r)^t' }],
      explore: { formula: 'P*(1+r/100)^t', y_label: 'your money ($)', x: range('t', 'Years', 0, 40), sliders: [range('r', 'Growth per year (%)', 0, 12, 7), range('P', 'Starting money ($)', 100, 2000, 1000)], try_this: 'Move growth from 7 to 10. Where does the green line pull away most: in the early years or the late ones?' },
      example: { setup: 'You start with $100 at 10% a year, for 3 years.', steps: ['Year 1: 100 * 1.1 = 110. You gained 10.', 'Year 2: 110 * 1.1 = 121. You gained 11, because you started the year with more.', 'Year 3: 121 * 1.1 = 133.10. You gained 12.10.'], answer: 'You have $133.10. Three flat gains of $10 would give only $130. The extra $3.10 is growth on growth.' },
      check: { question: 'Your money doubles in 10 years. If growth stays the same, how big is it after 20 years?', options: ['3 times the start', '4 times the start', '2.5 times the start'], why: 'The second doubling acts on money that has already doubled: 2 * 2 = 4.', correct_option: 1 },
      trap: { belief: 'Twice the time means twice the gain.', truth: 'Extra years multiply, they do not add. The last years do most of the work.' },
      one_line: 'Your gains earn their own gains, so time does the heavy lifting.',
      payoff: 'At 7%, money doubles about every 10 years. Ana\'s extra 10 years were one more doubling of an already large pile.',
      key_points: ['Growth multiplies, it does not add', 'The late years matter most', 'Starting early beats adding more later'],
      question: numeric('You invest $200 at 10% a year, compounded yearly. What is it worth after 2 years, in $?', 242, 0.5, '$242', ['Do one year at a time.', 'The second year grows the total from year one, not the original $200.'], 'Year 1: 200 * 1.1 = 220. Year 2: 220 * 1.1 = 242.', 'Adding $20 twice to get $240. That forgets the growth on the first $20.') },

    { key: 'losses', level: 2, concept_title: 'Why losses hurt more than gains help',
      hook: { situation: 'A fund falls 50% one year and rises 50% the next. The manager says, "Down 50, up 50. We\'re back to even."', question: 'You put in $100. Why do you only have $75?' },
      analogy: { picture: 'You photocopy a picture at half size. Then you enlarge the small copy by half. It does not come back to full size, because "half" of a small picture is less than "half" of a big one.', links: ['The picture = your money', 'Shrinking = the loss, taken from a big amount', 'Enlarging = the gain, added to a small amount'] },
      visual: { kind: 'bar', title: 'Your $100', labels: ['Start', 'After -50%', 'After +50%'], values: [100, 50, 75], series_name: '$' },
      notice: 'The fall was $50. The rise was only $25. Same percentage, but it was measured from a smaller pile.',
      terms: [{ symbol: 'd', meaning: 'the loss, as a decimal' }, { symbol: 'g', meaning: 'the gain you need, as a decimal' }],
      build: [
        { say: 'A percentage always means "of what you have right now". So a loss of d leaves this much of each dollar.', math: '1 - d' },
        { say: 'A gain then multiplies whatever is left.', math: '(1 - d)*(1 + g)' },
        { say: 'Being back to even means ending with the same 1 you started with.', math: '(1 - d)*(1 + g) = 1' },
        { say: 'Divide to find the gain you need. The less you have left, the more you must grow.', math: 'g = 1/(1 - d) - 1' }],
      explore: { formula: '100*(1-d/100)*(1+g/100)', y_label: 'what $100 becomes ($)', x: range('g', 'Gain afterwards (%)', 0, 200), sliders: [range('d', 'Loss first (%)', 0, 80, 50)], try_this: 'With a 50% loss, slide the gain until you are back at 100. Then try a loss of 10. How different is it?' },
      example: { setup: 'Your $1,000 falls 20%. What gain brings it back?', steps: ['After the fall: 1000 * 0.8 = 800.', 'You need to win back 1000 - 800 = 200.', 'Compare that with what you have now, not what you had: 200 / 800 = 25%.'], answer: 'A 20% loss needs a 25% gain. The hole always looks deeper from the bottom.' },
      check: { question: 'A stock falls 90%. What gain does it need to get back to where it was?', options: ['90%', '190%', '900%'], why: '$100 becomes $10. To get from 10 back to 100 it must gain 90, and 90 / 10 = 900%.', correct_option: 2 },
      trap: { belief: 'Down 10% then up 10% cancels out.', truth: 'You end at 1.1 * 0.9 = 0.99, so you lost 1%. Bigger swings lose more.' },
      one_line: 'A loss shrinks the pile you have to recover with, so you need a bigger gain to get back.',
      payoff: 'You lost half of $100, but then gained half of only $50. That is $25, so you stopped at $75. To break even you needed +100%.',
      key_points: ['Percentages apply to what you have now', 'Losing 50% needs a 100% gain', 'Avoiding big losses matters more than chasing big wins'],
      question: numeric('A portfolio falls 25%. What percentage gain does it need to get back to its starting value? Answer in %.', 33.33, 0.5, 'About 33.3%', ['Imagine it started at $100.', 'Divide what you need to win back by what you have left.'], '$100 falls to $75. You must win back 100 - 75 = 25. 25 / 75 = 33.3%.', 'Answering 25%, which measures the gain from the old, larger amount.') },

    { key: 'present-value', level: 2, concept_title: 'Present value: money has a date',
      hook: { situation: 'A friend owes you money and offers a choice: $100 today, or $105 a year from now. Your bank safely pays 10% a year.', question: '$105 is more than $100. So why is it the worse deal?' },
      analogy: { picture: 'Think of a plant shop. A small tree today and a tall tree next year are not the same thing at the same price. To compare them fairly, ask how small the tall tree would be if you wound the clock back a year.', links: ['The tree = an amount of money', 'Growing for a year = earning interest', 'Winding the clock back = discounting'] },
      visual: { kind: 'bar', title: 'Both choices, one year from now', labels: ['Take $105 later', 'Take $100 now and save it'], values: [105, 110], series_name: '$' },
      notice: 'To compare fairly, both bars must be on the same date. A year from now, the $100 has quietly become $110.',
      terms: [{ symbol: 'PV', meaning: 'value today' }, { symbol: 'FV', meaning: 'amount in the future' }, { symbol: 'r', meaning: 'what your money can earn per year, as a decimal' }, { symbol: 't', meaning: 'years to wait' }],
      build: [
        { say: 'You already know how to move money forward in time: multiply once per year.', math: 'FV = PV*(1+r)^t' },
        { say: 'Moving backward must undo that. The opposite of multiplying is dividing.', math: 'PV = FV/(1+r)^t' },
        { say: 'Try it on the friend\'s offer. What is $105 next year worth right now?', math: '105/1.1 = 95.45' },
        { say: 'Now both offers are in today\'s money: $100 against $95.45. The choice is easy.', math: '' }],
      explore: { formula: 'F/(1+r/100)^t', y_label: 'value today ($)', x: range('t', 'Years you must wait', 0, 40), sliders: [range('r', 'What money can earn (%)', 0, 15, 8), range('F', 'Amount you will receive ($)', 100, 2000, 1000)], try_this: 'Set the rate to 0. Then raise it slowly. What happens to money that is 30 years away?' },
      example: { setup: 'Someone will pay you $1,210 in 2 years. Money can earn 10%.', steps: ['Step back one year: 1210 / 1.1 = 1100.', 'Step back one more: 1100 / 1.1 = 1000.'], answer: 'It is worth $1,000 today. If they sell you that promise for $900, it is a bargain. At $1,100, it is not.' },
      check: { question: 'Interest rates go up. What happens to the value today of a payment 20 years away?', options: ['It rises', 'It falls', 'Nothing, the payment is fixed'], why: 'You divide by a bigger number, 20 times over. If money can grow faster, you need less today to reach the same amount.', correct_option: 1 },
      trap: { belief: '$1,000 is $1,000, whenever it arrives.', truth: 'Money you have now can grow. Never compare amounts from different dates until you move them to the same date.' },
      one_line: 'Money later is worth less than money now, because money now can grow.',
      payoff: '$100 today becomes $110 in a year at your bank. The $105 offer is only worth $95.45 today.',
      key_points: ['Forward in time: multiply. Backward: divide', 'Higher rates shrink future money', 'Every valuation is built on this idea'],
      question: numeric('What is the present value of $121 received in 2 years, if the interest rate is 10% a year? Answer in $.', 100, 0.5, '$100', ['Move the money back one year at a time.', 'Each step back divides by 1.1.'], '121 / 1.1 = 110. Then 110 / 1.1 = 100.', 'Subtracting 20% of 121. Discounting divides once per year, it does not subtract.') },

    { key: 'inflation', level: 1, concept_title: 'Real return: what your money can buy',
      hook: { situation: 'You put $100 in a savings account that pays 3%. A year later the screen says $103. That year, prices in the shops rose 5%.', question: 'Your balance went up. So why can you buy less than before?' },
      analogy: { picture: 'You walk up an escalator that is moving down. Your legs say you climbed 3 steps. But the escalator carried you down 5. Someone watching from the side sees you 2 steps lower.', links: ['Your steps up = the interest you earned', 'The escalator going down = rising prices', 'Where you really are = what you can buy'] },
      visual: { kind: 'compare', title: 'Start of the year vs end of the year', labels: ['Your savings ($)', 'Cost of the same shopping ($)'], values: [100, 100], values2: [103, 105], series_name: 'Start', series_name2: 'End' },
      notice: 'Both green bars grew, but the shopping grew more. At the start you could afford the full basket. At the end you are $2 short.',
      terms: [{ symbol: 'n', meaning: 'the return you see (nominal)' }, { symbol: 'i', meaning: 'inflation: how fast prices rise' }],
      build: [
        { say: 'Your money is multiplied by one number during the year.', math: '1 + n' },
        { say: 'The price of everything you buy is multiplied by another.', math: '1 + i' },
        { say: 'How many baskets can you buy? Money divided by price.', math: '(1 + n)/(1 + i)' },
        { say: 'With our numbers, you can buy about 98% of what you could before.', math: '1.03/1.05 = 0.981' },
        { say: 'For small rates, a quick subtraction gets very close: 3 - 5 = -2, so about 2% poorer.', math: '' }],
      explore: { formula: '100*((1+n/100)/(1+i/100))^t', y_label: 'what $100 can still buy ($)', x: range('t', 'Years', 0, 30), sliders: [range('n', 'Interest you earn (%)', 0, 10, 3), range('i', 'Inflation (%)', 0, 10, 5)], try_this: 'Make the two sliders equal. Then set interest to 0, like cash under a mattress, and look at year 30.' },
      example: { setup: 'You earn 10% on an investment while prices rise 4%.', steps: ['Your $100 becomes 100 * 1.1 = 110.', 'The $100 basket now costs 100 * 1.04 = 104.', 'Baskets you can buy: 110 / 104 = 1.058.'], answer: 'You are really about 5.8% richer. The quick way, 10 - 4 = 6, was close.' },
      check: { question: 'Which year made you richer in real terms?', options: ['Earned 12%, prices rose 11%', 'Earned 4%, prices rose 1%'], why: 'The first leaves about 12 - 11 = 1. The second leaves about 4 - 1 = 3. The smaller headline number won.', correct_option: 1 },
      trap: { belief: 'If my balance goes up, I am better off.', truth: 'Only if it goes up faster than prices. Cash that earns nothing loses value every year.' },
      one_line: 'What counts is not how many dollars you have, but how much they can buy.',
      payoff: 'Your money grew 3%, but prices grew 5%. Your $103 now buys about what $98 used to buy.',
      key_points: ['Real return is about your return minus inflation', 'A rising balance can hide a loss', 'Cash is not risk-free over long periods'],
      question: numeric('An investment returns 8% in a year when inflation is 3%. Roughly what is the real return, in %?', 5, 0.2, 'About 5% (4.85% exactly)', ['How much faster did your money grow than prices?', 'For small rates, subtracting is close enough.'], 'Quick way: 8 - 3 = 5. Exactly: 1.08 / 1.03 = 1.0485, which is 4.85%.', 'Adding the two rates. Inflation works against you.') },

    { key: 'diversification', level: 2, concept_title: 'Diversification: the only free lunch',
      hook: { situation: 'An ice cream shop earns 30% in a sunny year and loses 10% in a rainy one. An umbrella shop does the exact opposite. Sun and rain are equally likely.', question: 'Both shops are risky. So how can owning both have no risk at all?' },
      analogy: { picture: 'Two people sit on a see-saw. When one goes up, the other comes down. Watch either person and you see wild movement. Watch the middle of the plank and it does not move.', links: ['Each person = one investment', 'Going up and down = its good and bad years', 'The still middle = your mix of both'] },
      visual: { kind: 'table', title: 'What you earn', columns: ['', 'Sunny year', 'Rainy year', 'Average'], rows: [['Ice cream', '+30%', '-10%', '10%'], ['Umbrellas', '-10%', '+30%', '10%'], ['Half in each', '+10%', '+10%', '10%']] },
      notice: 'Read the last column first: the average is the same everywhere. Now read the last row: the bumps are gone.',
      terms: [{ symbol: 's', meaning: 'how much each investment swings' }, { symbol: 'c', meaning: 'how much they move together, from -1 to 1' }],
      build: [
        { say: 'The return of a mix is just the average of its parts. In a sunny year, half earns 30 and half loses 10.', math: '(30 - 10)/2 = 10' },
        { say: 'In a rainy year the roles swap, but the sum is the same.', math: '(-10 + 30)/2 = 10' },
        { say: 'So returns average out, but swings cancel. How well they cancel depends on whether the two move together.', math: '' },
        { say: 'For two equal swings, half in each, this is the swing that remains. If c is 1 nothing cancels. If c is -1 everything does.', math: 's*sqrt((1 + c)/2)' },
        { say: 'Real shares mostly move a little together, because a recession hits nearly everyone. That shared part never cancels.', math: '' }],
      explore: { formula: 's*sqrt((1+c)/2)', y_label: 'risk of the mix (%)', x: range('c', 'How much they move together', -1, 1), sliders: [range('s', 'Risk of each one alone (%)', 5, 40, 20)], try_this: 'Start at 1 and slide left. Notice that you win something long before you reach -1.' },
      example: { setup: 'Two shares each swing by 20%. They move together a little: c = 0.5. You put half in each.', steps: ['Put c into the formula: (1 + 0.5) / 2 = 0.75.', 'The square root of 0.75 is about 0.866.', 'The swing that remains: 20 * 0.866 = 17.3.'], answer: 'Risk drops from 20% to about 17%, and the expected return does not change. You paid nothing for that.' },
      check: { question: 'You own five airline shares. Are you well diversified?', options: ['Yes, five is more than one', 'Not really, they move together'], why: 'One jump in fuel prices hurts all five at once. What matters is how differently they behave, not how many you own.', correct_option: 1 },
      trap: { belief: 'More shares always means less risk.', truth: 'Only if they behave differently. And no mix of shares removes the risk that the whole market falls.' },
      one_line: 'Mix things that don\'t move together, and the bumps cancel while the average return stays.',
      payoff: 'When one shop has a bad year, the other has a good one. Half in each earns 10% whatever the weather.',
      key_points: ['Returns average, swings partly cancel', 'Low correlation is what helps', 'Market-wide risk always remains'],
      question: mcq('A portfolio holds 500 shares from many industries. Which risk is still there?', ['One company\'s CEO resigns', 'A recession that hits the whole economy', 'A fire at one factory', 'One product being recalled'], 1, ['Which event would hurt most of the 500 at the same time?', 'Swings cancel only when they are different.'], 'The other three hit one company, so they are tiny in a mix of 500. A recession hits nearly all of them together, so it cannot cancel.', 'Thinking enough shares removes all risk. It removes company risk, not market risk.') },

    { key: 'pe', level: 2, concept_title: 'The P/E ratio: is a share cheap?',
      hook: { situation: 'Share A costs $10. Share B costs $200. Your friend buys A "because it\'s cheaper".', question: 'How could the $200 share be the cheaper one?' },
      analogy: { picture: 'Two lemonade stands are for sale. One costs $10 and makes 50 cents a year. The other costs $200 and makes $20 a year. You would not compare the price tags. You would ask how long each takes to pay you back.', links: ['The price of the stand = the share price', 'What it makes each year = earnings per share', 'Years to pay you back = the P/E ratio'] },
      visual: { kind: 'bar', title: 'Years of profit you pay for', labels: ['Share A ($10, earns $0.50)', 'Share B ($200, earns $20)'], values: [20, 10], series_name: 'years' },
      notice: 'The $10 share has the longer bar. You pay 20 years of its profit, but only 10 years of B\'s.',
      terms: [{ symbol: 'P', meaning: 'price of one share' }, { symbol: 'EPS', meaning: 'profit per share, per year' }],
      build: [
        { say: 'A share is a slice of a business, and what the business makes is profit. So look at the profit belonging to one slice.', math: 'EPS = profit/shares' },
        { say: 'Now ask how many years of that profit the price equals. That is a division.', math: 'P/EPS' },
        { say: 'Share A:', math: '10/0.5 = 20' },
        { say: 'Share B:', math: '200/20 = 10' },
        { say: 'Turn it upside down and you get the yearly profit for each dollar you pay. For B that is 10 cents, for A only 5.', math: 'EPS/P' }],
      explore: { formula: 'P/N', y_label: 'P/E ratio', x: range('N', 'Yearly profit per share ($)', 2, 30), sliders: [range('P', 'Share price ($)', 20, 400, 200)], try_this: 'Keep the price still and move profit from 20 down to 10. The same share just became twice as expensive.' },
      example: { setup: 'A company makes $50 million a year and has 10 million shares. Each share costs $75.', steps: ['Profit per share: 50 / 10 = 5 dollars.', 'P/E: 75 / 5 = 15.'], answer: 'You pay $15 for each $1 of yearly profit. If similar companies trade at 25, ask why this one is cheaper. There may be a good reason.' },
      check: { question: 'Why might investors happily pay a P/E of 40?', options: ['They expect profit to grow a lot', 'A high P/E means a safer company', 'The share price is low'], why: 'The ratio uses today\'s profit. If profit doubles twice, 40 times today\'s profit is only 40 / 4 = 10 times the future one.', correct_option: 0 },
      trap: { belief: 'A low P/E means a bargain.', truth: 'It can also mean people expect profits to fall. The ratio tells you the price of the profit, not whether the profit will last.' },
      one_line: 'P/E tells you how many years of today\'s profit you pay for.',
      payoff: 'B costs 10 years of its profit and A costs 20. Per dollar of profit, the $200 share is half the price.',
      key_points: ['The price of one share tells you nothing alone', 'P/E = price divided by profit per share', 'High P/E usually means growth is expected'],
      question: numeric('A share trades at $60. The company earned $4 per share last year. What is its P/E ratio?', 15, 0.1, '15', ['How many years of profit does the price equal?', 'Divide the price by the earnings per share.'], '60 / 4 = 15.', 'Dividing the wrong way round. 4 / 60 gives the earnings yield, about 6.7%.') },

    { key: 'bonds', level: 3, concept_title: 'Why bond prices fall when rates rise',
      hook: { situation: 'You pay $1,000 for a safe bond. In one year it returns your $1,000 plus $50. The next day, new bonds just as safe start paying $80.', question: 'Your bond still pays every cent it promised. So why will nobody give you $1,000 for it any more?' },
      analogy: { picture: 'You bought a voucher worth one coffee and one cookie for $10. Next day the shop sells vouchers for one coffee and two cookies, also for $10. Your voucher still works perfectly. But to sell it, you must drop your price.', links: ['Your voucher = your old bond', 'The extra cookie = the higher interest on new bonds', 'Dropping your price = the bond\'s price falling'] },
      visual: { kind: 'compare', title: 'What each $1,000 bond pays in a year', labels: ['Interest ($)', 'Total you get back ($)'], values: [50, 1050], values2: [80, 1080], series_name: 'Your bond', series_name2: 'New bond' },
      notice: 'At the same price, the new bond pays $30 more. The only thing about your bond that can change is its price.',
      terms: [{ symbol: 'C', meaning: 'interest the bond pays' }, { symbol: 'r', meaning: 'rate buyers can get elsewhere, as a decimal' }],
      build: [
        { say: 'What the bond pays is printed on it. In one year it hands over a fixed amount.', math: '1000 + 50 = 1050' },
        { say: 'A buyer can now earn 8% elsewhere. So they ask: what price today would grow at 8% into $1,050?', math: 'price*1.08 = 1050' },
        { say: 'Undo the growth by dividing. This is just present value.', math: '1050/1.08 = 972.22' },
        { say: 'In general, the rate sits underneath. Make the bottom bigger and the result gets smaller.', math: '(1000 + C)/(1 + r)' }],
      explore: { formula: '(1000+C)/(1+r/100)^t', y_label: 'bond price ($)', x: range('r', 'Rate elsewhere (%)', 0, 15), sliders: [range('t', 'Years until it pays', 1, 30, 1), range('C', 'Interest paid at the end ($)', 0, 100, 50)], try_this: 'Raise the years from 1 to 30. The line gets much steeper: long bonds are far more sensitive to rates.' },
      example: { setup: 'Same bond, but this time rates fall to 2%.', steps: ['It still pays $1,050 in a year.', 'Buyers can only get 2% elsewhere: 1050 / 1.02 = 1029.41.'], answer: 'Your bond is now worth about $1,029. You gained $29 because everyone else\'s choices got worse.' },
      check: { question: 'Rates jump by 2%. Which bond loses more value?', options: ['One that pays back in 1 year', 'One that pays back in 30 years'], why: 'With the 30-year bond you are stuck with the lower interest for 30 years, not one. That is worth a much bigger discount.', correct_option: 1 },
      trap: { belief: 'Government bonds are safe, so their price cannot fall.', truth: 'The payments are safe. The price is not, unless you hold the bond until it pays back.' },
      one_line: 'A bond\'s payments are fixed, so when better deals appear, its price must drop to compete.',
      payoff: 'Buyers can get $80 elsewhere. They will only take your $50 bond at about $972, where it earns them 8% too.',
      key_points: ['Rates up, bond prices down', 'Longer bonds move more', 'Hold to the end and you still get what was promised'],
      question: mcq('Interest rates fall sharply. What happens to the price of an existing bond with a fixed coupon?', ['It falls, because rates fell', 'It rises, because its fixed payments now look generous', 'It stays the same, because the payments are fixed', 'It drops to zero'], 1, ['Would you rather own the old bond or a new one?', 'Think about which side of the fraction the rate is on.'], 'New bonds now pay less, so the old, higher payments are in demand. In the formula, a smaller rate underneath gives a bigger price.', 'Assuming price and rate move the same way. They always move in opposite directions.') },

    { key: 'fees', level: 1, concept_title: 'What a 1% fee really costs',
      hook: { situation: 'Two funds both earn 7% a year. One charges nothing. The other charges a fee of "just 1%". You invest $10,000 in each for 40 years.', question: 'The fee is only 1%. How does it eat almost a third of your money?' },
      analogy: { picture: 'Two runners set off side by side. One is just a tiny bit slower. After a minute you can hardly see a gap. After three hours they are not even on the same street.', links: ['Each runner = one fund', 'The tiny speed difference = the yearly fee', 'The length of the race = how long you invest'] },
      visual: { kind: 'bar', title: '$10,000 after 40 years', labels: ['No fee (7%)', '1% fee (6%)'], values: [149745, 102857], series_name: '$' },
      notice: 'The gap is about $47,000. That is more than four times what you put in at the start.',
      terms: [{ symbol: 'P', meaning: 'money you start with' }, { symbol: 'r', meaning: 'yearly return' }, { symbol: 'f', meaning: 'yearly fee' }, { symbol: 't', meaning: 'years' }],
      build: [
        { say: 'The fee is taken every year from your whole pile, not only from the profit. So you really grow at the return minus the fee.', math: 'r - f' },
        { say: 'Put that into the growth formula you know.', math: 'P*(1 + r - f)^t' },
        { say: 'In one year the damage is small: $10,700 against $10,600.', math: '10700 - 10600 = 100' },
        { say: 'But that missing $100 would have grown too, for 39 more years. So would next year\'s. You lose the fee and everything it would have become.', math: '' }],
      explore: { formula: 'P*(1+(r-f)/100)^t', y_label: 'your money ($)', x: range('t', 'Years', 0, 40), sliders: [range('f', 'Yearly fee (%)', 0, 3, 1), range('r', 'Return before fees (%)', 2, 12, 7), range('P', 'Starting money ($)', 1000, 20000, 10000)], try_this: 'Put your finger on year 40 and move the fee from 0 to 2. Then do the same at year 5.' },
      example: { setup: 'You have $100. A fund returns 10% before a 2% fee, for 2 years.', steps: ['You really grow at 10 - 2 = 8 percent.', 'Year 1: 100 * 1.08 = 108.', 'Year 2: 108 * 1.08 = 116.64.'], answer: 'You have $116.64. Without the fee you would have $121. In two years the fee cost you over a fifth of your profit.' },
      check: { question: 'A fund returns 5% and charges 1%. What share of that year\'s profit does the fee take?', options: ['1%', '5%', '20%'], why: 'You earned 5 and paid 1 of it: 1 / 5 = 20%. Fees look small because they are quoted against your whole pile.', correct_option: 2 },
      trap: { belief: 'A 1% fee costs me 1%.', truth: 'It costs 1% every single year, plus all the growth that money would have made.' },
      one_line: 'A small fee, charged every year, also takes all the growth that money would have made.',
      payoff: 'You grew at 6% instead of 7% for 40 years: about $102,857 instead of $149,745. That is 31% less.',
      key_points: ['Compare your return after fees', 'Fees compound just like returns', 'You control fees, you do not control markets'],
      question: numeric('You invest $100 in a fund that returns 8% a year before a 2% yearly fee. What do you have after 2 years, in $?', 112.36, 0.1, '$112.36', ['What rate do you really grow at?', 'Subtract the fee first, then compound for two years.'], 'You grow at 8 - 2 = 6 percent. 100 * 1.06 = 106. Then 106 * 1.06 = 112.36.', 'Taking the fee only once at the end. It is charged every year.') },

    { key: 'beta', level: 3, concept_title: 'Beta and alpha: luck or skill?',
      hook: { situation: 'The market rose 10% this year. A fund manager made 15% and says, "I beat the market by 5%. That\'s skill."', question: 'How could you make 15% this year with no skill at all?' },
      analogy: { picture: 'Two boats rise on the same tide. One is on a normal rope. The other is on a lever that lifts it one and a half times as far. When the tide comes in, the second boat looks brilliant. When the tide goes out, it drops one and a half times as far too.', links: ['The tide = the whole market', 'The lever = beta', 'Rising by itself, without the tide = alpha'] },
      visual: { kind: 'table', title: 'A share with a beta of 1.5', columns: ['Market', 'Share usually moves'], rows: [['+10%', '+15%'], ['0%', '0%'], ['-10%', '-15%'], ['-20%', '-30%']] },
      notice: 'Look at the bottom half. The same thing that made 15% in a good year loses 15% in a bad one.',
      terms: [{ symbol: 'b', meaning: 'beta: how strongly it follows the market' }, { symbol: 'm', meaning: 'market return' }, { symbol: 'a', meaning: 'alpha: the part the market does not explain' }],
      build: [
        { say: 'Some shares move more than the market and some less. Beta is that multiplier.', math: 'b*m' },
        { say: 'If this manager simply owns shares with a beta of 1.5, a 10% market gives them this much for free.', math: '1.5*10 = 15' },
        { say: 'Skill is only what is left over after the market\'s part is removed.', math: 'a = R - b*m' },
        { say: 'Here, R was 15. So nothing is left. (The full version also adjusts for the risk-free rate. The idea is the same.)', math: '15 - 15 = 0' }],
      explore: { formula: 'a+b*m', y_label: 'fund return (%)', x: range('m', 'Market return (%)', -20, 20), sliders: [range('b', 'Beta', 0, 2, 1.5), range('a', 'Alpha (%)', -5, 5, 0)], try_this: 'Change beta: the line tilts. Change alpha: the whole line lifts. Only the lift helps you in every market.' },
      example: { setup: 'The market rises 8%. Fund X has a beta of 0.5 and returns 7%. Ignore the risk-free rate.', steps: ['The market explains 0.5 * 8 = 4 percent.', 'What is left over: 7 - 4 = 3 percent.'], answer: 'X earned less than the market, but it has an alpha of 3%. It did better than its risk explains.' },
      check: { question: 'Next year the market falls 20%. What do you expect from the fund with a beta of 1.5 and no alpha?', options: ['A fall of about 20%', 'A fall of about 30%', 'A small gain, thanks to skill'], why: 'The multiplier works both ways: 1.5 * 20 = 30.', correct_option: 1 },
      trap: { belief: 'Beating the market proves skill.', truth: 'In a rising market, taking more risk also beats it. Remove the market\'s part first, then look at many years, not one.' },
      one_line: 'Beta is the ride the market gives you, and alpha is what you add yourself.',
      payoff: 'Own shares that move 1.5 times as much as the market. When it rises 10%, you make 15% without choosing anything well.',
      key_points: ['Beta multiplies the market, up and down', 'Alpha = return minus the market\'s part', 'Judge a manager on alpha, not on return'],
      question: numeric('The market returns 10%. A fund with a beta of 1.2 returns 14%. Ignoring the risk-free rate, what is its alpha, in %?', 2, 0.05, '2%', ['First find how much the market explains.', 'Multiply beta by the market return, then subtract.'], 'The market explains 1.2 * 10 = 12. Alpha is 14 - 12 = 2.', 'Subtracting the market return directly, 14 - 10 = 4. That ignores the extra risk taken.') }
  ];

  var FINANCE = /financ|invest|asset|bank|quant|trad(er|ing)|stock|portfolio|equity|wealth|hedge|fund manager|buffett|munger|dalio|lynch|graham|\bcfa\b|\bfrm\b|risk manage|money/i;

  /* next(): the next core lesson for this learner, or null. New ones first, in order, then any still answered wrong. */
  function applies(state) {
    var p = state.profile;
    return !!(p && FINANCE.test(p.goal || '') && (!p.language || p.language === 'English') && state.curriculum);
  }
  // Topics the AI should not teach again.
  var COVERS = [/^(owner\W?s?\s+)?equity\b|assets?\b.*liabilit|balance sheet|accounting equation/i, /compound/i, /recover\w* from (a )?loss|loss(es)? (vs|versus|and|hurt).*gain|volatility drag/i, /present value|time value|discounting/i,
    /inflation|real return|purchasing power/i, /diversif/i, /\bp\/e\b|price.(to|and).earnings/i, /bond price|bonds?\b.*interest rate|interest rate.*\bbonds?/i, /\bfees?\b|expense ratio/i, /\bbeta\b/i];
  var SMALL = /^(a|an|and|the|of|in|on|for|to|is|are|what|why|how|your|you|vs|with|understanding|introduction|intro|basic|basics|concept|power)$/;
  function words(t) { return String(t || '').toLowerCase().replace(/['’]/g, '').replace(/[^\p{L}\p{N} ]+/gu, ' ').split(' ').filter(function (w) { return w && !SMALL.test(w); }).map(function (w) { return w.length > 3 ? w.replace(/(ing|es|s)$/, '') : w; }); }
  /* Has this topic been taught already, by a core lesson or one of the last 12 AI lessons? */
  function covered(state, title) {
    if (sets(state).some(function (s) { return s.covers.some(function (r) { return r.test(title); }); })) return true;
    var a = words(title);
    return a.length > 0 && (state.attempts || []).filter(function (x) { return x.ai; }).slice(-12).some(function (x) {
      var b = words(x.concept); if (!b.length) return false;
      var same = a.filter(function (w) { return b.indexOf(w) >= 0; }).length;
      return same === a.length && same === b.length || Math.min(a.length, b.length) > 1 && same === Math.min(a.length, b.length);
    });
  }
  // Written sets, in the order they are taught. quant-lessons.js adds one for quant and trading goals.
  var SETS = [{ goal: FINANCE, lessons: LESSONS, covers: COVERS }];
  function sets(state) { return applies(state) ? SETS.filter(function (s) { return s.goal.test(state.profile.goal); }) : []; }
  function pool(state) { return sets(state).reduce(function (a, s) { return a.concat(s.lessons); }, []); }
  function titles(state) { return pool(state).map(function (l) { return l.concept_title; }); }
  // Once every lesson is answered, they come back one level higher, taking turns with the AI's own lessons.
  function next(state, level) {
    if (!applies(state)) return null;
    var done = {}, last = {}, top = {}, log = state.attempts || [];
    (state.attempts || []).forEach(function (a) { if (String(a.id).indexOf('core-') === 0) { last[a.id] = a.at; if (a.correct) { done[a.id] = true; top[a.id] = Math.max(top[a.id] || 0, a.level || 0); } } });
    var all = pool(state), L = all.filter(function (l) { return !last['core-' + l.key]; })[0] ||
      all.filter(function (l) { var id = 'core-' + l.key; return !done[id] && Date.now() - last[id] > 10 * 60000; })[0];
    if (!L && level && !(log.length && String(log[log.length - 1].id).indexOf('core-') === 0)) {
      L = all.filter(function (l) { var id = 'core-' + l.key; return done[id] && top[id] < level && Date.now() - last[id] > 6 * 3600000; }).sort(function (a, b) { return last['core-' + a.key] - last['core-' + b.key]; })[0];
    }
    if (!L) return null;
    var copy = JSON.parse(JSON.stringify(L));
    copy.visual = Object.assign({}, BLANK, copy.visual); copy.core = true;
    var n = Math.max(1, Math.min(5, level || L.level));
    if (global.SGCore.ladder) { copy.byLevel = JSON.parse(JSON.stringify(global.SGCore.ladder(L))); copy.question = copy.byLevel[n - 1]; } else n = L.level;
    copy.difficulty = n;
    return { id: 'core-' + L.key, level: n, lesson: copy };
  }

  global.SGCore = { LESSONS: LESSONS, SETS: SETS, add: function (s) { SETS.push(s); }, range: range, mcq: mcq, numeric: numeric, next: next, titles: titles, applies: applies, covered: covered };
})(typeof window !== 'undefined' ? window : globalThis);
