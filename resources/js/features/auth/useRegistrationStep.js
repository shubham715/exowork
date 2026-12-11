import {useLayoutEffect, useRef} from 'react';

export default function useRegistrationStep(step, formRef) {
    const previousStep = useRef(step);
    useLayoutEffect(() => {
        if (previousStep.current === step) return;
        previousStep.current = step;
        const form = formRef.current;
        if (!form) return;
        const heading = form.querySelector('.reg-form-head h2');
        heading?.focus({preventScroll: true});
        // Run after React commits the new step and before the browser paints it.
        // Scrolling the card respects its sticky-header scroll margin.
        form.scrollIntoView({block: 'start', behavior: 'instant'});
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const animations = [...form.children]
            .filter(element => !element.classList.contains('reg-footer'))
            .map(element => element.animate([
                {opacity: 0, transform: 'translateY(6px)'},
                {opacity: 1, transform: 'translateY(0)'},
            ], {duration: 180, easing: 'ease-out'}));
        return () => animations.forEach(animation => animation.cancel());
    }, [step, formRef]);
}
