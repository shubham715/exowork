import React, {useEffect, useState} from 'react';
import axios from 'axios';
import {useNavigate} from 'react-router-dom';

export function useCandidateIdentity(enabled = true) {
    const navigate = useNavigate();
    const [candidate, setCandidate] = useState(null);
    const [photo, setPhoto] = useState(null);
    useEffect(() => {
        if (!enabled) return;
        const controller = new AbortController();
        axios.get('/candidate-api/profile', {signal: controller.signal})
            .then(({data}) => setCandidate(data.candidate))
            .catch(error => {
                if (error.response?.status === 401) navigate('/login?role=candidate', {replace:true});
            });
        return () => controller.abort();
    }, [enabled, navigate]);
    return {candidateProfile: photo ? {...candidate, photo_url: photo} : candidate, setPhoto};
}

export default function CandidateAvatar({src, children}) {
    const [failed, setFailed] = useState(null);
    return src && failed !== src
        ? <img className="candidate-avatar-image" src={src} alt="" onError={() => setFailed(src)}/>
        : children;
}
