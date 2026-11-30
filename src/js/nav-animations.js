import { gsap } from "gsap";

export function initNavAnimations() {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const animateNewHeader = (header) => {
        if (reducedMotion) {
            gsap.set(header, { autoAlpha: 1, y: 0 });
            return;
        }
        gsap.fromTo(header,
            { autoAlpha: 0, y: -12 },
            { autoAlpha: 1, y: 0, duration: 0.42, ease: "power2.out", overwrite: true }
        );
    };

    const app = document.querySelector("#app");
    if (app) {
        let lastHeader = null;
        let quizActive = false;
        const observer = new MutationObserver(() => {
            const header = app.querySelector(".top-navbar");
            if (header && header !== lastHeader) {
                lastHeader = header;
                if (!animateNewHeader.hasAnimated) {
                    animateNewHeader.hasAnimated = true;
                    animateNewHeader(header);
                }
            }

            const quizCard = app.querySelector(".card:has(.quiz-heading)");
            if (quizCard && !quizActive) {
                quizActive = true;
                if (reducedMotion) {
                    gsap.set(quizCard, { autoAlpha: 1, y: 0, scale: 1 });
                } else {
                    gsap.fromTo(quizCard,
                        { autoAlpha: 0, y: 18, scale: 0.99 },
                        { autoAlpha: 1, y: 0, scale: 1, duration: 0.5, ease: "power3.out", overwrite: true }
                    );
                }
            } else if (!quizCard) {
                quizActive = false;
            }
        });
        observer.observe(app, { childList: true, subtree: true });
    }

    const status = document.querySelector("#online-students");
    if (status && !reducedMotion) {
        gsap.fromTo(status,
            { autoAlpha: 0, y: -12 },
            { autoAlpha: 1, y: 0, duration: 0.42, ease: "power2.out", delay: 0.08 }
        );
    }
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initNavAnimations, { once: true });
} else {
    initNavAnimations();
}
