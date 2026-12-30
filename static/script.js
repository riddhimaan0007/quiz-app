let questions = [];

const questionElement = document.getElementById("question");
const answerButtons = document.getElementById("answer-buttons");
const nextButton = document.getElementById("next-btn");
const timerElement = document.getElementById("timer");
const boardElement = document.getElementById("board");
const boardTitle = document.getElementById("board-title");

let currentQuestionIndex = 0;
let score = 0;
let timerId;

async function startQuiz(){
    const response = await fetch("/questions");
    questions = await response.json();
    currentQuestionIndex = 0;
    score = 0;
    nextButton.innerHTML = "Next";
    showQuestion();
}
function showQuestion(){
    resetState();
    let currentQuestion = questions[currentQuestionIndex];
    let questionNo = currentQuestionIndex + 1;
    questionElement.textContent = questionNo + ". " + currentQuestion.
    question;

    const q = currentQuestion;
    [["A", q.a], ["B", q.b], ["C", q.c], ["D", q.d]].forEach(([letter, text]) => {
        const button = document.createElement("button");
        button.textContent = text;
        button.classList.add("btn");
        button.dataset.letter = letter;
        button.addEventListener("click", selectAnswer);
        answerButtons.appendChild(button);
    });
    startTimer();
}

function resetState(){
    nextButton.style.display = "None";
    while(answerButtons.firstChild){
        answerButtons.removeChild(answerButtons.firstChild)
    }
    clearInterval(timerId);
    timerElement.textContent = "";
    boardElement.innerHTML = "";
    boardTitle.style.display = "none";
}

async function selectAnswer(e){
    clearInterval(timerId);
    const selectedBtn = e.target;
    const buttons = Array.from(answerButtons.children);
    buttons.forEach(button => button.disabled = true);

    const response = await fetch("/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            id: questions[currentQuestionIndex].id,
            letter: selectedBtn.dataset.letter
        })
    });
    const result = await response.json();

    if(result.correct) score++;
    else selectedBtn.classList.add("incorrect");

    buttons.forEach(button => {
        if(button.dataset.letter === result.answer) button.classList.add("correct");
    });
    nextButton.style.display = "block";
}

function showScore(){
    resetState();
    questionElement.innerHTML = `You scored ${score} out of ${questions.length}!`;
    nextButton.innerHTML = "Play Again";
    nextButton.style.display = "block";
    saveScore();
}

function handleNextButton(){
    currentQuestionIndex++;
    if(currentQuestionIndex < questions.length){
        showQuestion();
    }else{
        showScore();
    }
}

function startTimer(){
    clearInterval(timerId);          // stop any old timer first
    let timeLeft = 5;
    timerElement.textContent = "Time left: " + timeLeft + "s";

    timerId = setInterval(() => {
        timeLeft--;
        timerElement.textContent = "Time left: " + timeLeft + "s";

        if(timeLeft <= 0){
            clearInterval(timerId);
            timerElement.textContent = "Time's up!";
            Array.from(answerButtons.children).forEach(b => b.disabled = true);
            showCorrectAnswer().then(() => nextButton.style.display = "block");
        }
    }, 1000);
}

async function showCorrectAnswer(){
    const response = await fetch("/check", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({
            id: questions[currentQuestionIndex].id,
            letter: ""
        })
    });
    const result = await response.json();

    Array.from(answerButtons.children).forEach(button => {
        if(button.dataset.letter === result.answer) button.classList.add("correct");
    });
}

async function saveScore(){
    const name = prompt("Enter your name:") || "Anonymous";

    await fetch("/score", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({name: name, score: score, total: questions.length})
    });

    const response = await fetch("/leaderboard");
    const rows = await response.json();
    boardTitle.style.display = "block";

    rows.forEach(row => {
        const item = document.createElement("li");
        item.textContent = row.name + ": " + row.score + "/" + row.total;
        boardElement.appendChild(item);
    });
}

nextButton.addEventListener("click", ()=>{
    if(currentQuestionIndex < questions.length){
        handleNextButton();
    }else{
        startQuiz();
    }
});

startQuiz();