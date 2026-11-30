import { EDICOES } from "virtual:edicoes";

export let userState = {
    correctAnswers: 0,
    questionId: [],
    answers: [],
};

export const state = {
    screen: 'HOME',
    resetToken: null,
    accountSection: 'stats',
    simulationMode: 'full',
    subject: null,
    reviewQueue: [],
    reviewSize: 20,
    test: null,
    currentIndex: 0,
    correctAnswers: 0,
    editionSelected: EDICOES.at(-1),
    currentResultIndex: 0,
    totalQuestions: 0,
    arrayAnswers: [],
    timerDurationMinutes: 300,
    timerDeadline: null,
    timerExpired: false,
    quizFinalized: false,
    selectedAnswer: null,
    answerRevealed: false,
};
