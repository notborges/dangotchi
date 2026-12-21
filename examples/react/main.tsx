import { Dangotchi, type DangotchiRef } from "dangotchi/react";
import { useRef } from "react";
import { createRoot } from "react-dom/client";

function SignIn() {
  const avatar = useRef<DangotchiRef>(null);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        avatar.current?.cheer();
      }}
    >
      <Dangotchi ref={avatar} name="Pedro" size={160} />
      <p>
        <label>
          Email{" "}
          <input type="email" onFocus={(event) => avatar.current?.follow(event.target)} onBlur={() => avatar.current?.follow(null)} />
        </label>
      </p>
      <p>
        <label>
          Password{" "}
          <input type="password" onFocus={(event) => avatar.current?.lookAway(event.target)} onBlur={() => avatar.current?.lookAway(null)} />
        </label>
      </p>
      <button>Sign in</button>
    </form>
  );
}

createRoot(document.getElementById("app")!).render(<SignIn />);
