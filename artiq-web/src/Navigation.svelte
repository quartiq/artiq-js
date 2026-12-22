<script lang="ts">
  import logo from "./assets/artiq.svg";

  let {
    names,
    path,
    navigate,
  }: {
    names: string[];
    path: string;
    navigate: (path: string) => void;
  } = $props();
</script>

<nav>
  <img src={logo} alt="ARTIQ" />
  {#each names as name}
    <button
      aria-current={path === `/${name}` ? "page" : undefined}
      onclick={() => navigate(`/${name}`)}
    >
      {name}
    </button>
  {/each}
</nav>

<style>
  nav {
    display: flex;
    background: var(--color-bg-beta);
  }

  button {
    padding: 0.65rem 1.25rem;
    color: inherit;
    text-decoration: none;
  }

  button[aria-current="page"] {
    background: var(--color-bg-alpha);
    box-shadow: inset 0 -2px var(--color-fg-alpha);
  }

  img {
    height: 2rem;
    align-self: center;
    margin-inline: 1rem;
  }

  @media (prefers-color-scheme: dark) {
    img {
      filter: invert(1);
    }
  }
</style>
