import { ApolloClient, InMemoryCache, HttpLink } from "@apollo/client";

const getApiUrl = () => {
  if (typeof window === "undefined") {
    return (
      process.env.GRAPHQL_INTERNAL_URL ||
      process.env.NEXT_PUBLIC_GRAPHQL_API_URL ||
      "http://127.0.0.1:4000/graphql"
    );
  }
  if (process.env.NEXT_PUBLIC_GRAPHQL_API_URL) {
    return process.env.NEXT_PUBLIC_GRAPHQL_API_URL;
  }
  if (window.location.protocol === "https:") {
    if (window.location.hostname.endsWith(".nenorae.my.id")) {
      return "https://indexer.nenorae.my.id/graphql";
    }
    return `${window.location.origin}/graphql`;
  }
  if (window.location.hostname) {
    return `http://${window.location.hostname}:4000/graphql`;
  }
  return "https://indexer.nenorae.my.id/graphql";
};

const httpLink = new HttpLink({
  uri: getApiUrl(),
});

const client = new ApolloClient({
  link: httpLink,
  cache: new InMemoryCache(),
});

export default client;
