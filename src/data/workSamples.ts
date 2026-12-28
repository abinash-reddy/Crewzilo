/**
 * Finished work shown on the home page. Each answer is copied unchanged from a
 * real run of the published agent through the API, using the agent's own
 * example task. Replace an entry only with the output of another real run.
 */
export interface WorkSample {
  agent: string
  title: string
  task: string
  answer: string
  /** From pressing run to the finished answer. */
  seconds: number
}

export const WORK_SAMPLES_DATE = '28 December 2026'

export const WORK_SAMPLES: WorkSample[] = [
  {
    "agent": "StockKeeper",
    "title": "What a shop should reorder, and by when",
    "task": "Rice: 40 kg left, sell 6 kg a day. Oil: 12 bottles, sell 3 a day. Sugar: 25 kg, sell 2 kg a day. Supplier takes 3 days.",
    "answer": "| Item | Days left | Order quantity (with its unit) | Order by |\n| :--- | :--- | :--- | :--- |\n| Oil | 4 | 42 bottles | 29 Dec 2026 |\n| Rice | 7 | 80 kg | 31 Dec 2026 |\n| Sugar | 13 | 27 kg | 06 Jan 2027 |\n\nThe most urgent item is Oil, which needs to be ordered by 29 Dec 2026.",
    "seconds": 31
  },
  {
    "agent": "ReviewPulse",
    "title": "Eight food reviews turned into three fixes",
    "task": "Reviews: 1) Great taste, slow delivery. 2) Food came cold. 3) Love the biryani! 4) Waited 70 minutes. 5) Friendly staff. 6) Late again, but tasty. 7) App crashed at payment. 8) Best dosa in town.",
    "answer": "| No. | Review | Feeling | Theme |\n| :--- | :--- | :--- | :--- |\n| 1 | Great taste, slow delivery. | Mixed | Delivery & Taste |\n| 2 | Food came cold. | Negative | Temperature / Food Quality |\n| 3 | Love the biryani! | Positive | Food Quality |\n| 4 | Waited 70 minutes. | Negative | Delivery |\n| 5 | Friendly staff. | Positive | Service |\n| 6 | Late again, but tasty. | Mixed | Delivery & Taste |\n| 7 | App crashed at payment. | Negative | App / Tech |\n| 8 | Best dosa in town. | Positive | Food Quality |\n\nSentiment split (Feeling | Count | %)\n- Positive | 3 | 37.5%\n- Mixed | 2 | 25.0%\n- Negative | 3 | 37.5%\n\nTop themes\n- Delivery: 3 (\"Great taste, slow delivery.\", \"Waited 70 minutes.\", \"Late again, but tasty.\")\n- Food Quality: 3 (\"Love the biryani!\", \"Great taste, slow delivery.\", \"Best dosa in town.\")\n- Temperature / Food Quality: 1 (\"Food came cold.\")\n- Service: 1 (\"Friendly staff.\")\n- App / Tech: 1 (\"App crashed at payment.\")\n\nTop 3 recommended fixes\n1. Optimize delivery logistics and dispatch times to address chronic delays and cold food complaints.\n2. Fix technical bugs in the mobile app, specifically focusing on stability during the payment checkout process.\n3. Establish temperature-controlled packaging to ensure meals arrive hot despite transit times.",
    "seconds": 24
  },
  {
    "agent": "PriceWise",
    "title": "The right price for a handmade candle",
    "task": "A candle costs me ₹85 in wax and ₹25 in packaging. Rent is ₹12,000 a month. I want at least 40% margin.",
    "answer": "Cost per unit: 85 + 25 = 110\n\n| Option | Price | Profit per unit | Margin % | Break-even quantity |\n|---|---|---|---|---|\n| Option 1 (Minimum 40% Margin) | 183.33 | 73.33 | 40.0% | 164 |\n| Option 2 (Rounded Price) | 200.00 | 90.00 | 45.0% | 134 |\n| Option 3 (50% Margin) | 220.00 | 110.00 | 50.0% | 110 |\n\nI recommend Option 2 because it satisfies your minimum 40% margin requirement while providing a clean, easy-to-market price point and a lower break-even volume than Option 1.",
    "seconds": 37
  },
  {
    "agent": "MeetingMinutes",
    "title": "A messy chat turned into a to-do list",
    "task": "Asha: we launch the new menu on Monday. Ravi: I will print the cards by Friday. Asha: fine, and someone must call the vegetable supplier. Ravi: do we keep the old combo offer? Asha: decide next week.",
    "answer": "### Summary\n1. The new menu is scheduled to launch on Monday.\n2. Ravi agrees to print the menu cards by Friday.\n3. Asha notes that someone needs to call the vegetable supplier.\n4. Ravi raises the question of whether to keep the old combo offer.\n5. The team decides to postpone the decision regarding the combo offer until next week.\n\n### Decisions List\n- Launch the new menu on Monday.\n- Print the menu cards by Friday.\n- Postpone the decision on keeping the old combo offer until next week.\n\n| Task | Owner | Due | Quote from transcript |\n| :--- | :--- | :--- | :--- |\n| Print the cards | Ravi | Friday | \"I will print the cards by Friday.\" |\n| Call the vegetable supplier | Unassigned | Unassigned | \"and someone must call the vegetable supplier.\" |\n\n### Open Questions\n- Who will call the vegetable supplier?\n- Should the old combo offer be kept?",
    "seconds": 20
  },
  {
    "agent": "FollowUp",
    "title": "Three polite reminders for a quiet customer",
    "task": "I sent a quote of ₹45,000 for a kitchen repair to Mrs Rao last week. She liked it but has not replied.",
    "answer": "Here are the three follow-up messages for Mrs Rao regarding the ₹45,000 kitchen repair quote:\n\n### 1. First Follow-up\n* **Send on:** 2026-12-30 (Wednesday)\n* **Channel:** WhatsApp / Email\n* **Message:** Hi Mrs Rao, hope you are well. I wanted to check if you had any questions regarding the ₹45,000 kitchen repair quote I sent last week. Would you like to review the specific materials we plan to use for the cabinets?\n\n### 2. Second Follow-up\n* **Send on:** 2027-01-02 (Saturday)\n* **Channel:** Phone / WhatsApp\n* **Message:** Hello Mrs Rao, following up on the ₹45,000 kitchen repair estimate. Since kitchen layouts vary, would it be helpful if we discussed the exact timeline for completing the work so you can plan around it?\n\n### 3. Third Follow-up (Closing)\n* **Send on:** 2027-01-07 (Thursday)\n* **Channel:** Email\n* **Message:** Dear Mrs Rao, I understand you might be busy or still considering your options for the ₹45,000 kitchen repair. I will close this request for now, but please feel free to reach out whenever you are ready to move forward. Have a wonderful week!",
    "seconds": 15
  },
  {
    "agent": "SplitBill",
    "title": "A dinner bill split fairly between four",
    "task": "Dinner was ₹3,600 plus 5% tax. Four of us, but only two had the ₹800 dessert.",
    "answer": "| Person | Items | Tax and tip | Owes |\n|---|---|---|---|\n| Person 1 | ₹1,100.00 | ₹55.00 | ₹1,155.00 |\n| Person 2 | ₹1,100.00 | ₹55.00 | ₹1,155.00 |\n| Person 3 | ₹700.00 | ₹35.00 | ₹735.00 |\n| Person 4 | ₹700.00 | ₹35.00 | ₹735.00 |\n\nThe shares add up to the bill total of ₹3,780.00.",
    "seconds": 5
  }
]
