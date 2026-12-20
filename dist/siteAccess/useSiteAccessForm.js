"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.useSiteAccessForm = useSiteAccessForm;
const react_1 = require("react");
const pure_1 = require("./pure");
/**
 * Everything a splash needs except the look: field values, busy, the error line and submit. An app's own splash calls
 * this and only draws: `const form = useSiteAccessForm(props)`.
 */
function useSiteAccessForm(props) {
    const [password, setPasswordRaw] = (0, react_1.useState)('');
    const [username, setUsernameRaw] = (0, react_1.useState)('');
    const [busy, setBusy] = (0, react_1.useState)(false);
    const [error, setError] = (0, react_1.useState)(null);
    const canSubmit = props.needsPassword && !busy && !!password && (!props.needsUsername || !!username.trim());
    const submit = async () => {
        if (!canSubmit)
            return;
        setBusy(true);
        setError(null);
        const result = await props.onSubmit(password, props.needsUsername ? username.trim() : undefined);
        if ('reason' in result) {
            setBusy(false);
            setError((0, pure_1.unlockErrorMessage)(result, props.appName));
            if (result.reason === 'wrong')
                setPasswordRaw('');
        }
    };
    return {
        password,
        setPassword: (v) => { setPasswordRaw(v); if (error)
            setError(null); },
        username,
        setUsername: (v) => { setUsernameRaw(v); if (error)
            setError(null); },
        busy,
        error,
        canSubmit,
        submit,
    };
}
