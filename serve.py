import sys

from main import main


if __name__ == "__main__":
    main(["serve", *sys.argv[1:]], default_host="0.0.0.0")
